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

it("ranks ten observations above two lucky kills in ratio order", async () => {
  events.splice(0);
  const row = { timestamp:new Date("2026-01-02T00:00Z"), scale:"solo", killerIp:1200, victimIp:1200,
    killerWeapon:"MAIN_AXE",victimWeapon:"MAIN_MACE",totalKillFame:250 };
  for(let i=0;i<10;i++) events.push(i<6?row:{...row,killerWeapon:"MAIN_MACE",victimWeapon:"MAIN_AXE"});
  events.push(...Array(2).fill({...row,killerWeapon:"MAIN_SWORD"}));
  const data = await getLiveMetaBuilds("asia","all","weapon","all",{sort:"winRate"});
  expect(data.items[0].weaponCode).toBe("MAIN_AXE");
  expect(data.items.find(r=>r.weaponCode==="MAIN_SWORD")?.sampleLabel).toBe("표본 부족");
  expect(data.fetchedAt).toBe(row.timestamp.toISOString());
});

it("compares equipped sides across time with a common denominator, including empty slots", async () => {
  events.splice(0);
  for (let i=0;i<20;i++) {
    const recent=i<10;
    events.push({timestamp:new Date(20000-i*1000),scale:"solo",killerIp:1200,victimIp:1200,
      killerWeapon:"MAIN_AXE",victimWeapon:"MAIN_MACE",killerArmor:"ARMOR_LEATHER_SET1",
      victimArmor:recent?"ARMOR_LEATHER_SET1":null,totalKillFame:100});
  }
  const data=await getLiveMetaBuilds("asia","solo");
  expect(data.gearStats.find(r=>r.slot==="갑옷")).toMatchObject({
    matches:30,kills:20,pickRate:75,winRate:66.7,pickChange:50,winChange:-50,
  });
  expect(data.periods).toMatchObject({previous:20,recent:20});
  const low=await getLiveMetaBuilds("asia","solo","weapon","low");
  expect(low.gearStats).toEqual([]);
  events.splice(9);
  expect((await getLiveMetaBuilds("asia")).gearStats[0].pickChange).toBeNull();
});
