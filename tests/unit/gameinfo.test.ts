import { afterEach, expect, it, vi } from "vitest";
import {
  battleEvents,
  findPlayer,
  guildLogo,
  history,
  observedTeams,
  weaponStats,
  loadouts,
} from "@/lib/albion/gameinfo";

const hero = { Id: "p1", Name: "Tester", GuildName: "Alpha" };
const enemy = { Id: "p2", Name: "Other", GuildName: "Beta" };
const kill = {
  EventId: 3,
  BattleId: 9,
  TimeStamp: "2026-03-01T10:30:00Z",
  Killer: hero,
  Victim: enemy,
  Participants: [{ ...hero, Equipment: { MainHand: { Type: "T6_MAIN_AXE" } } }],
  GroupMembers: [
    {
      Id: "p3",
      Name: "Medic",
      GuildName: "Alpha",
      Equipment: { MainHand: { Type: "T5_MAIN_HOLYSTAFF" } },
    },
  ],
};
afterEach(() => vi.unstubAllGlobals());

it("matches exact names and distinguishes unavailable deaths from an empty list", async () => {
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(
      Response.json({ players: [{ ...hero, Name: "Tester2" }, hero] }),
    )
    .mockResolvedValueOnce(Response.json([kill, kill]))
    .mockResolvedValueOnce(new Response(null, { status: 503 }));
  vi.stubGlobal("fetch", fetch);
  expect(await findPlayer("asia", "tester")).toEqual(hero);
  const result = await history("asia", hero);
  expect(result.missing).toEqual(["데스"]);
  expect(result.events).toHaveLength(1);
});

it("excludes unrelated battles, counts each fighter once, keeps non-killers and unknown gear", async () => {
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValue(
        Response.json([kill, { ...kill, EventId: 5, BattleId: 7 }]),
      ),
  );
  const events = await battleEvents("asia", 9);
  expect(events).toHaveLength(1);
  const teams = observedTeams(events);
  expect(teams.map((t) => t.members.length)).toEqual([2, 1]);
  expect(teams[0].summary).toBe("근접 1 · 힐 1");
  expect(teams[1].summary).toBe("장비 미확인 1");
});

it("merges tiers for the selected player without borrowing opponents' weapons", () => {
  const death = {
    ...kill,
    EventId: 4,
    Killer: enemy,
    Victim: { ...hero, Equipment: { MainHand: { Type: "T8_MAIN_AXE@3" } } },
  };
  expect(weaponStats([kill, kill, death], enemy.Id)).toEqual([
    { weapon: "장비 미확인", kills: 1, deaths: 1 },
  ]);
  expect(weaponStats([kill, kill, death], hero.Id)).toEqual([
    { weapon: "MAIN_AXE", kills: 1, deaths: 1 },
  ]);
});

it("loads battle-specific pages and retains roster members with no equipment", async () => {
  const first = Array.from({ length: 50 }, (_, i) => ({
    ...kill,
    EventId: 100 + i,
  }));
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(Response.json(first))
    .mockResolvedValueOnce(
      Response.json([first[0], { ...kill, EventId: 150 }]),
    );
  vi.stubGlobal("fetch", fetch);
  const events = await battleEvents("asia", 9, 51);
  expect(fetch.mock.calls[1][0]).toContain(
    "/events/battle/9?limit=50&offset=50",
  );
  expect(events).toHaveLength(51);
  const teams = observedTeams(events, [
    { id: hero.Id, name: hero.Name, guildName: "Alpha", kills: 5, deaths: 0 },
    { id: "absent", name: "Absent", guildName: "Alpha", kills: 0, deaths: 0 },
  ]);
  expect(teams).toHaveLength(1);
  expect(teams[0].kills).toBe(5);
  expect(teams[0].summary).toBe("근접 1 · 장비 미확인 1");
});

it("does not fill missing equipment from other encounters", () => {
  const next = {
    ...kill,
    EventId: 42,
    TimeStamp: "2026-03-01T11:30:00Z",
    Participants: [],
    Killer: {
      ...hero,
      Equipment: { Armor: { Type: "T6_ARMOR_LEATHER_DRAGON" } },
    },
  };
  const snapshots = loadouts([kill, next, next], hero.Id);
  expect(snapshots.map((s) => s.gear.MainHand?.Type)).toEqual([
    undefined,
    "T6_MAIN_AXE",
  ]);
  expect(snapshots[0].gear.Armor?.Type).toBe("T6_ARMOR_LEATHER_DRAGON");
});

it("only forwards official guild images and leaves missing crests blank", async () => {
  const fetch = vi.fn();
  vi.stubGlobal("fetch", fetch);
  for (const Logo of [
    null,
    "https://fakealbiononline.com/logo.png",
    "https://albiononline.com@other.org/logo",
  ]) {
    fetch.mockResolvedValueOnce(Response.json({ Logo }));
    expect(await guildLogo("asia", "abc")).toBeNull();
  }
  const Logo = "https://render.albiononline.com/logo.png";
  fetch.mockResolvedValueOnce(Response.json({ Logo }));
  expect(await guildLogo("asia", "abc")).toBe(Logo);
});

it("retries a temporary battle failure once but never retries a missing ID", async () => {
  const { battleSummary } = await import("@/lib/albion/gameinfo");
  const call = vi.fn().mockResolvedValueOnce(new Response(null, {status: 503}))
    .mockResolvedValueOnce(Response.json({ id: 9, startTime: kill.TimeStamp, totalKills: 0, players: {} }))
    .mockResolvedValueOnce(new Response(null, {status: 404}));
  vi.stubGlobal("fetch", call);
  expect((await battleSummary("asia", 9)).id).toBe(9);
  await expect(battleSummary("asia", 10)).rejects.toThrow("404");
  expect(call).toHaveBeenCalledTimes(3);
});
