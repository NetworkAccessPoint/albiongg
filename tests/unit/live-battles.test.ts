import { afterEach, expect, it, vi } from "vitest";
import { prisma } from "@/lib/db";
import { getRecentTopBattles } from "@/lib/albion/live-battles";
import { pruneBattles, refreshPage } from "@/lib/albion/battle-collector";

// Keep test inserts and retention deletes isolated from real server regions.
const region = `test-${process.pid}-${Date.now()}` as "asia";
const hour = 3600000;
const now = Date.now();
function battle(id: number, hours: number, size = 50) {
  return {
    id, startTime: new Date(now - hours * hour).toISOString(),
    totalFame: id * 100,
    players: Object.fromEntries(Array.from({ length: size }, (_, i) => [i, {}])),
  };
}

afterEach(async () => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  await prisma.battleSummary.deleteMany({ where: { region } });
  await prisma.apiCache.deleteMany({where:{key:{in:["battle-check:"+region,"battle-recovery:"+region]}}});
});

it("pages past 400 small battles, stores summaries once and reads without upstream", async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(now);
  const rows = Array.from({ length: 400 }, (_, i) => battle(i + 10, 1, 5));
  rows.push(battle(1, 24), battle(2, 25), battle(3, -1), battle(4, 2), battle(5, 1),
    battle(5, 1), battle(6, 168), battle(7, 169));
  const fetchPage = vi.fn(async (url: string) => {
    const offset = Number(new URL(url).searchParams.get("offset"));
    return Response.json(rows.slice(offset, offset + 50));
  });
  vi.stubGlobal("fetch", fetchPage);
  await prisma.battleSummary.create({data:{region,battleId:999n,startTime:new Date(now-100*hour),
    playerCount:1,totalFame:0n,totalKills:0,topGuilds:[]}});
  let result = await refreshPage(region);
  let inserted = result.inserted;
  while (result.pending) {
    result = await refreshPage(region,true);
    inserted += result.inserted;
  }
  await prisma.battleSummary.deleteMany({where:{region,battleId:999n}});
  expect(inserted).toBe(405);
  expect(fetchPage).toHaveBeenCalledTimes(9);
  expect((await refreshPage(region)).inserted).toBe(0);
  expect(fetchPage).toHaveBeenCalledTimes(10);
  vi.stubGlobal("fetch", async () => new Response(null, { status: 503 }));
  await expect(refreshPage(region)).rejects.toThrow();
  const load = () => getRecentTopBattles(region, 8, { sort: "recent", minPlayers: 50 });
  expect((await load()).map(b => b.id)).toEqual([5, 4, 1]);
  expect(await getRecentTopBattles((region + "-other") as "europe")).toEqual([]);
  const week = await getRecentTopBattles(region, 2, { range: "week", minPlayers: 50 });
  expect(week.map(b => b.id)).toEqual([6, 5]);
  vi.setSystemTime(now + 1000);
  expect((await load()).map(b => b.id)).toEqual([5, 4]);
  expect(await pruneBattles(region)).toBe(1);
  expect(await prisma.battleSummary.count({ where: { region } })).toBe(404);
});

it("persists partial progress and resumes past a known page after new battles shift the feed", async () => {
  const rows = Array.from({ length: 175 }, (_, i) => battle(i + 1, 1));
  let feed = rows.slice(150);
  let fail = false;
  const offsets: number[] = [];
  vi.stubGlobal("fetch", async (url: string) => {
    const offset = Number(new URL(url).searchParams.get("offset"));
    offsets.push(offset);
    if (fail && offset >= 90) return new Response(null, {status:429,headers:{"Retry-After":"90"}});
    return Response.json(feed.slice(offset,offset+50));
  });
  await refreshPage(region);
  feed = rows;
  fail = true;
  await refreshPage(region);
  await refreshPage(region,true);
  await expect(refreshPage(region,true)).rejects.toMatchObject({retryMs:90000});
  const saved = await prisma.battleSummary.count({where:{region}});
  expect(saved).toBeGreaterThan(100);
  expect(saved).toBeLessThan(175);
  fail = false;
  feed = [battle(999,0), ...rows];
  await refreshPage(region);
  expect(await refreshPage(region,true)).toMatchObject({pending:true});
  expect(offsets.at(-1)).toBeGreaterThanOrEqual(90);
  await refreshPage(region,true);
  expect(await prisma.battleSummary.count({where:{region}})).toBe(176);
  expect(await refreshPage(region)).toMatchObject({pending:false,inserted:0});
});

it("paces history in small batches and resumes after throttling", async () => {
  const { backfillRegion } = await import("@/lib/albion/battle-collector");
  const offsets: number[] = [];
  const upstream = async (url: string) => {
    const offset = Number(new URL(url).searchParams.get("offset"));
    offsets.push(offset);
    return Response.json(Array.from({ length: 50 }, (_, i) => battle(offset + i + 1, 1)));
  };
  vi.stubGlobal("fetch", upstream);
  expect(await backfillRegion(region, 0)).toBe(150);
  vi.stubGlobal("fetch", async () => new Response(null, { status: 429 }));
  await expect(backfillRegion(region, 0)).rejects.toThrow("429");
  vi.stubGlobal("fetch", upstream);
  expect(await backfillRegion(region, 0)).toBe(100);
  expect(offsets).toEqual([0, 50, 100, 100, 150, 200]);
});

it("pages through the full week without shifting when new or historical rows arrive", async () => {
  const { getBattlePage } = await import("@/lib/albion/live-battles");
  const rows = Array.from({ length: 43 }, (_, i) => ({
    region, battleId: BigInt(i + 1), startTime: new Date(now - 48 * hour),
    playerCount: 5, totalFame: BigInt(43 - i), totalKills: 0, topGuilds: [],
  }));
  await prisma.battleSummary.createMany({ data: rows });
  const filters = { range: "week", sort: "recent", minPlayers: 0 } as const;
  const first = await getBattlePage(region, filters, 1);
  expect(first.total).toBe(43);
  expect(first.pages).toBe(3);
  expect(first.items).toHaveLength(20);
  await prisma.battleSummary.createMany({ data: [
    { ...rows[0], battleId: BigInt(44), startTime: new Date(now - hour), collectedAt: new Date(first.asOf + 1) },
    { ...rows[0], battleId: BigInt(45), collectedAt: new Date(first.asOf + 1) },
  ] });
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(first.asOf + 600000);
  const second = await getBattlePage(region, filters, 2, first.asOf);
  const last = await getBattlePage(region, filters, 999, first.asOf);
  expect(last.page).toBe(3);
  expect(last.items).toHaveLength(3);
  expect([...first.items, ...second.items, ...last.items].map(b => b.id))
    .toEqual(Array.from({ length: 43 }, (_, i) => 43 - i));
  const fame = await getBattlePage(region, { ...filters, sort: "totalfame" }, 2, first.asOf);
  expect(fame.items[0].id).toBe(21);
  const empty = await getBattlePage(region, { ...filters, minPlayers: 50 }, 2);
  expect(empty).toMatchObject({ page: 1, pages: 1, total: 0, items: [] });
  expect((await getBattlePage(region, { ...filters, range: "day" }, 1, first.asOf)).total).toBe(0);
});

it("pages exact guild participation outside the top four without upstream lookups", async () => {
  const { getBattlePage } = await import("@/lib/albion/live-battles");
  const guilds = Object.fromEntries(["A", "B", "C", "D", "Night Owls"].map((name, i) =>
    [String(i), { id: String(i), name, kills: 10 - i }]));
  const rows = Array.from({ length: 22 }, (_, i) => ({
    ...battle(i + 1, i + 5, 8), guilds,
  }));
  const upstream = vi.fn(async () => Response.json([
    ...rows,
    { ...battle(23, 1), guilds: { other: { id: "other", name: "Night Owls II" } } },
    { ...battle(24, 1), players: { p: { guildName: "Night Owls" } } },
    { ...battle(25, 169), guilds },
  ]));
  vi.stubGlobal("fetch", upstream);
  expect((await refreshPage(region)).inserted).toBe(24);
  const filters = { guild: "  nIGHT Owls  ", range: "week", sort: "recent" } as const;
  const first = await getBattlePage(region, filters, 1);
  const last = await getBattlePage(region, filters, 2, first.asOf);
  expect(first.total).toBe(23);
  expect(first.guildStats).toMatchObject({ total: 23, eligible: 24, covered: 22, kills: 132, deaths: 0 });
  expect(first.guildStats?.frequent[0]).toEqual(["A", 22]);
  expect(first.guildStats?.opponents).toEqual([]);
  expect(last.guildStats).toEqual(first.guildStats);
  const key = "battle:" + region + ":1:v3";
  const e = { EventId: 1, Killer: { GuildName: "Night Owls" }, Victim: { GuildName: "Rival" } };
  await prisma.apiCache.create({data: {key, category:"battle", expiresAt:new Date(Date.now()+60000),
    payload: { summary: {totalKills: 2}, events: [e, e, {EventId: 2,Killer:{GuildName:"A"},Victim:{GuildName:"B"}}] } }});
  try {
    expect((await getBattlePage(region, filters, 1)).guildStats).toMatchObject({
      detailed: 1, complete: 1, opponents: [{ name: "Rival", fights: 1, kills: 1, deaths: 0, wins: 1 }],
    });
  } finally { await prisma.apiCache.delete({ where: {key} }); }
  expect(first.items[0].id).toBe(24);
  expect(last.items.map(b => b.id)).toEqual([20, 21, 22]);
  expect((await getBattlePage(region, { ...filters, range: "day" }, 1)).total).toBe(20);
  expect((await getBattlePage(region, { ...filters, minPlayers: 10 }, 1)).total).toBe(0);
  expect((await getBattlePage(region, { ...filters, guild: "night" }, 1)).total).toBe(0);
  expect(upstream).toHaveBeenCalledTimes(1);
});

it("revisits gaps even after ten thousand records with a bounded fetch", async () => {
  const { backfillRegion } = await import("@/lib/albion/battle-collector");
  await prisma.$executeRaw`INSERT INTO "BattleSummary" ("region","battleId","startTime","playerCount","totalFame","totalKills","topGuilds")
    SELECT ${region}, i, now() - CASE WHEN i <= 150 THEN interval '1 hour' ELSE interval '3 hours' END, 5, 100, 1, '[]'::jsonb FROM generate_series(1,10000) i`;
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(Math.floor(now / 600000) * 600000 + 300000);
  const call = vi.fn(async () => Response.json([battle(10001, 2)]));
  vi.stubGlobal("fetch", call);
  expect(await backfillRegion(region, 0)).toBe(1);
  expect(call).toHaveBeenCalledWith(expect.stringContaining("offset=100"), expect.anything());
});
