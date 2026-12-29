import { afterEach, expect, it, vi } from "vitest";
import { prisma } from "@/lib/db";
import { getRecentTopBattles } from "@/lib/albion/live-battles";
import { collectRegion, pruneBattles } from "@/lib/albion/battle-collector";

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
  expect(await collectRegion(region, false, 0)).toBe(405);
  expect(fetchPage).toHaveBeenCalledTimes(9);
  expect(await collectRegion(region, false, 0)).toBe(0);
  expect(fetchPage).toHaveBeenCalledTimes(10);
  vi.stubGlobal("fetch", async () => new Response(null, { status: 503 }));
  await expect(collectRegion(region, false, 0)).rejects.toThrow();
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

it("keeps the last successful overlap when a later page fails", async () => {
  const rows = Array.from({ length: 50 }, (_, i) => battle(i + 1, 1));
  vi.stubGlobal("fetch", vi.fn()
    .mockResolvedValueOnce(Response.json(rows))
    .mockResolvedValueOnce(new Response(null, { status: 503 })));
  await expect(collectRegion(region, false, 0)).rejects.toThrow("503");
  expect(await prisma.battleSummary.count({ where: { region } })).toBe(0);
  vi.stubGlobal("fetch", async () => Response.json(rows));
  expect(await collectRegion(region, true, 0, 50)).toBe(50);
  expect(await collectRegion(region, true, 0, 50)).toBe(0);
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
