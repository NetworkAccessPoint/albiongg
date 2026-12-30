import { it, vi, expect } from "vitest";
import { getGoldHistory } from "@/lib/albion/market";

it("serves the requested tail from a single regional cache", async () => {
  const rows = Array.from({length:168},(_,i)=>({ price:i+1, timestamp:new Date(i*3600000).toISOString() }));
  const mock = vi.spyOn(globalThis,"fetch").mockImplementation(async()=>Response.json(rows));
  try {
    expect(await getGoldHistory("asia", 10)).toEqual(rows.slice(-10));
    expect(await getGoldHistory("asia", 168)).toHaveLength(168);
    expect(mock).toHaveBeenCalledTimes(1);
  } finally { mock.mockRestore(); }
});

it("rejects invalid price points and respects explicit time offsets", async () => {
  const mock = vi.spyOn(globalThis,"fetch").mockResolvedValue(Response.json([
    { price:125, timestamp:"2026-12-01T09:00:00+09:00" },
    { price:0, timestamp:"2026-12-01T09:00:00Z" },
    { price:33, timestamp:"invalid" },
  ]));
  try {
    expect(await getGoldHistory("europe")).toEqual([{price:125,timestamp:"2026-12-01T00:00:00.000Z"}]);
  } finally { mock.mockRestore(); }
});
