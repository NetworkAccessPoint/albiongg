import { afterEach, expect, it, vi } from "vitest";
import { getRecentTopBattles } from "@/lib/albion/live-battles";

vi.mock("@/lib/db-cache", () => ({
  getDbCache: async () => null,
  setDbCache: async () => {},
}));

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function battle(id: number, hours: number, size = 50) {
  return {
    id, startTime: new Date(Date.now() - hours * 3600000).toISOString(),
    totalFame: id * 100,
    players: Object.fromEntries(Array.from({ length: size }, (_, i) => [i, {}])),
  };
}

it("pages past small battles, deduplicates and rechecks the rolling window on cache hits", async () => {
  vi.useFakeTimers();
  const first = Array.from({ length: 49 }, (_, i) => battle(i + 10, 1, 49));
  first.push(battle(1, 24));
  const second = [battle(1, 24), battle(2, 25), battle(3, -1), battle(4, 2), battle(5, 1)];
  const fetchPage = vi.fn(async (url: string) =>
    Response.json(new URL(url).searchParams.get("offset") === "50" ? second : first));
  vi.stubGlobal("fetch", fetchPage);
  const load = () => getRecentTopBattles("asia", 4, { sort: "recent", minPlayers: 50 });
  expect((await load()).map(b => b.id)).toEqual([5, 4, 1]);
  vi.advanceTimersByTime(1000);
  expect((await load()).map(b => b.id)).toEqual([5, 4]);
  expect(fetchPage).toHaveBeenCalledTimes(2);
});

it("enforces seven days and orders by fame before limiting", async () => {
  vi.useFakeTimers();
  const rows = [battle(1, 3), battle(4, 169), battle(2, 168), battle(3, 30)];
  vi.stubGlobal("fetch", async () => Response.json(rows));
  const result = await getRecentTopBattles("europe", 2, { range: "week", sort: "totalfame" });
  expect(result.map(b => b.id)).toEqual([3, 2]);
});

it("filters expired fallback data when the killboard goes offline", async () => {
  vi.useFakeTimers();
  const fetchPage = vi.fn()
    .mockResolvedValueOnce(Response.json([battle(1, 23.99), battle(2, 1)]))
    .mockResolvedValueOnce(new Response(null, { status: 503 }));
  vi.stubGlobal("fetch", fetchPage);
  const load = () => getRecentTopBattles("americas", 1, { sort: "recent" });
  await load();
  vi.advanceTimersByTime(4 * 60000);
  expect((await load()).map(b => b.id)).toEqual([2]);
  expect(fetchPage).toHaveBeenCalledTimes(2);
});
