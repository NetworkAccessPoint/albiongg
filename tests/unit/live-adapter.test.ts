import { describe, expect, it, vi, afterEach } from "vitest";
import { analyzeCharacterSnapshot } from "@/lib/albion/analytics";
import { searchPlayers, type Fighter, type KillEvent } from "@/lib/albion/gameinfo";
import { buildLiveSnapshotFromGameinfo } from "@/lib/albion/live-adapter";

describe("Live Gameinfo Adapter & Search Candidates", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("converts live Fighter + KillEvents into a NormalizedCharacterSnapshot compatible with deterministic analytics", () => {
    const person: Fighter = {
      Id: "livePlayerId1234567890",
      Name: "StormCleaver",
      GuildName: "Red Watch",
      GuildId: "guildId123456789012345",
      KillFame: 4200000,
      DeathFame: 1100000,
    };

    const events: KillEvent[] = [
      {
        EventId: 1001,
        BattleId: 500,
        TimeStamp: "2026-03-18T10:00:00Z",
        TotalVictimKillFame: 120000,
        Killer: {
          ...person,
          AverageItemPower: 1250,
          Equipment: {
            MainHand: { Type: "T6_MAIN_AXE@1", Quality: 3 },
            OffHand: { Type: "T6_OFF_TORCH", Quality: 2 },
            Head: { Type: "T6_HEAD_LEATHER_SET2", Quality: 2 },
            Armor: { Type: "T6_ARMOR_LEATHER_SET1", Quality: 3 },
            Shoes: { Type: "T6_SHOES_PLATE_SET1", Quality: 2 },
            Cape: null,
            Bag: null,
            Mount: null,
            Food: null,
            Potion: null,
          },
        },
        Victim: { Id: "enemy1", Name: "RivalOne" },
        Participants: [person],
        GroupMembers: [person],
      },
      {
        EventId: 1002,
        BattleId: 501,
        TimeStamp: "2026-03-17T12:00:00Z",
        TotalVictimKillFame: 95000,
        Killer: { Id: "enemy2", Name: "RivalTwo" },
        Victim: {
          ...person,
          AverageItemPower: 1210,
          Equipment: {
            MainHand: { Type: "T6_2H_DUALAXE_KEEPER@1", Quality: 2 },
            OffHand: null,
            Head: { Type: "T6_HEAD_CLOTH_HELL", Quality: 2 },
            Armor: { Type: "T6_ARMOR_LEATHER_SET3", Quality: 2 },
            Shoes: { Type: "T6_SHOES_CLOTH_ROYAL", Quality: 2 },
            Cape: null,
            Bag: null,
            Mount: null,
            Food: null,
            Potion: null,
          },
        },
        Participants: [],
        GroupMembers: [],
      },
    ];

    const snapshot = buildLiveSnapshotFromGameinfo(
      "asia",
      person,
      events,
      new Date("2026-03-18T12:00:00Z"),
    );

    const big = buildLiveSnapshotFromGameinfo("asia", { ...person, KillFame: 4_000_000_000 },
      [...events, { ...events[0], EventId: 111111, TimeStamp: "2025-01-01T00:00:00Z" }],
      new Date("2026-03-18T12:00:00Z"));
    const compared = buildLiveSnapshotFromGameinfo("asia", person, [
      ...events, events[0], { ...events[0], EventId: 99, TimeStamp: "2026-03-11T12:00:00Z" },
    ], new Date("2026-03-18T12:00:00Z"));
    expect(compared.trend?.week).toMatchObject({ kills: 1, deaths: 1 });
    expect(compared.trend?.month.kills).toBe(2);
    const daily = compared.trend!.daily;
    expect(daily).toHaveLength(30);
    expect(daily[29]).toEqual({ kills: 1, deaths: 0 });
    expect(daily[28]).toEqual({ kills: 0, deaths: 1 });
    expect(daily[22]).toEqual({ kills: 1, deaths: 0 });
    expect(daily.slice(-7).reduce((n, d) => n + d.kills, 0)).toBe(compared.trend?.week.kills);
    expect(big.trend?.daily.reduce((n, d) => n + d.kills, 0)).toBe(1);
    expect(compared.trend?.weapons.find(w => w.name === "배틀액스")).toMatchObject({
      week: { kills: 1 }, month: { kills: 2 },
    });
    expect(big.combatSummary.killFame).toBe(4_000_000_000);
    expect(big.combatSummary.soloKills).toBe(1);
    expect(analyzeCharacterSnapshot(big).evidenceRefs.map(e => e.interpretationKo).join(" ")).not.toContain("고기동 추격형 도끼");
    expect(snapshot.isFixture).toBe(false);
    expect(snapshot.source).toBe("albion-gameinfo-api");
    expect(snapshot.combatSummary.soloKills).toBe(1);
    expect(snapshot.combatSummary.deathsCount).toBe(1);
    expect(snapshot.loadouts).toHaveLength(2);
    expect(snapshot.missingFields).toContain("food_potion_history");

    const analysis = analyzeCharacterSnapshot(snapshot);
    expect(analysis.preferredWeapons.length).toBe(2);
    expect(analysis.missingDataWarnings.length).toBeGreaterThanOrEqual(3);
    expect(analysis.evidenceRefs.length).toBeGreaterThanOrEqual(3);
  });

  it("returns close player candidates when searchPlayers finds no exact match and skips malformed entries", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          players: [
            { Id: "", Name: "BrokenEntry" },
            { Id: "validId01", Name: "StormCleaver", GuildName: "Red Watch" },
            { Id: "validId02", Name: "StormBlade", GuildName: "Blue Guard" },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );

    const result = await searchPlayers("asia", "Storm");
    expect(result.exact).toBeNull();
    expect(result.candidates).toHaveLength(2);
    expect(result.candidates.map((c) => c.Name)).toEqual([
      "StormCleaver",
      "StormBlade",
    ]);
  });
});
