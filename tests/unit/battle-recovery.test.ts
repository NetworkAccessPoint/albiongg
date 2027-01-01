import { afterEach, expect, it, vi } from "vitest";
import { backfillRegion } from "@/lib/albion/battle-collector";
import { prisma } from "@/lib/db";

vi.mock("@/lib/db", () => ({ prisma: {
  battleSummary: { count: vi.fn(), createMany: vi.fn(async () => ({ count: 0 })) },
  $queryRaw: vi.fn(),
} }));

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("rechecks an internal gap before the initial history scan finishes, then resumes the tail", async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(3 * 300000);
  vi.mocked(prisma.battleSummary.count).mockResolvedValue(550);
  vi.mocked(prisma.$queryRaw).mockResolvedValue([{ pos: 151, minutes: 19 }]);
  const offsets: number[] = [];
  vi.stubGlobal("fetch", async (url: string) => {
    const offset = Number(new URL(url).searchParams.get("offset"));
    offsets.push(offset);
    return Response.json(Array.from({ length: 50 }, (_, i) => ({
      id: offset + i + 1, startTime: new Date().toISOString(),
    })));
  });
  await backfillRegion("asia", 0);
  expect(offsets).toEqual([100, 150]);
  vi.setSystemTime(4 * 300000);
  await backfillRegion("asia", 0);
  expect(offsets.slice(2)).toEqual([500, 550, 600]);
});

it("rotates regions and never requests the forbidden offset at the end of history", async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(199 * 3 * 300000);
  vi.mocked(prisma.battleSummary.count).mockResolvedValue(11000);
  vi.mocked(prisma.$queryRaw).mockResolvedValue([]);
  const call = vi.fn(async () => Response.json(Array.from({ length: 50 }, (_, i) => ({
    id: i + 1, startTime: new Date().toISOString(),
  }))));
  vi.stubGlobal("fetch", call);
  await backfillRegion("europe", 0);
  expect(call).not.toHaveBeenCalled();
  await backfillRegion("asia", 0);
  expect(call).toHaveBeenCalledWith(expect.stringContaining("offset=9950"), expect.anything());
  expect(call).toHaveBeenCalledTimes(1);
});
