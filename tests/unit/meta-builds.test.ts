import { expect, it, vi } from "vitest";
import { getLiveMetaBuilds } from "@/lib/albion/meta-builds";

const events = vi.hoisted(() => [] as object[]);
vi.mock("@/lib/db", () => ({ prisma: { killboardEvent: { findMany: async () => events } } }));
vi.mock("@/lib/albion/killboard-collector", () => ({
  collectKillboardEvents: async () => 0, getLastCollectedAt: () => 0,
}));

it("filters before ranking, including matchups from the selected side's IP only", async () => {
  const row = { timestamp: new Date(), scale: "solo", killerWeapon: "MAIN_AXE", victimWeapon: "MAIN_MACE",
    killerIp: 900, victimIp: 1500, totalKillFame: 100 };
  for (let i = 0; i < 65; i++) {
    const r = { ...row, killerWeapon: "OTHER_" + i };
    events.push(r, r, r);
  }
  events.push(row, row, { ...row, killerIp: 1600 });
  const result = await getLiveMetaBuilds("asia", "all", "weapon", "low", { line: "도끼" });
  expect(result.items).toHaveLength(1);
  expect(result.items[0].bestMatchups[0].matches).toBe(2);
  const high = await getLiveMetaBuilds("asia", "all", "weapon", "high", { line: "도끼" });
  expect(high.items).toHaveLength(0);
});
