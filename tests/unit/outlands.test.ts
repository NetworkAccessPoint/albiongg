import { expect, it } from "vitest";
import { WORLD_MAP_ZONES } from "@/lib/albion/world-map-data";

it("uses the game world coordinates and recorded Outlands markers", () => {
  const zones = WORLD_MAP_ZONES.filter(z => z.continent === "아웃랜드");
  expect(zones).toHaveLength(284);
  for (const zone of zones) {
    expect(zone.ox).toBeCloseTo(270 + (zone.wx + 25) * 0.85);
    expect(zone.oy).toBeCloseTo(270 + (165 - zone.wy) * 0.85);
  }
  const count = (marker: string) => zones.filter(z => z.pois.includes(marker)).length;
  expect(count("성 (Castle)")).toBe(23);
  expect(count("성 전초기지")).toBe(95);
  expect(count("밀수꾼의 아지트")).toBe(35);
  expect(count("풍부한 자원 지대")).toBe(30);
  expect(count("월드 보스")).toBe(8);
  expect(zones.find(z => z.name === "Avalanche Ravine")?.pois).toContain("성 (Castle)");
});
