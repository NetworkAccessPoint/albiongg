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

it("aligns every Royal zone to the high-resolution terrain grid", async () => {
  const { royalPoint, royalTiles } = await import("@/lib/albion/world-map-data");
  const { readFileSync } = await import("node:fs");
  expect(royalPoint(28.21, -288.95)).toEqual({ rx: 251, ry: 256 });
  for (const tile of royalTiles) {
    const data = readFileSync("public" + tile.src);
    expect([data.readUInt16LE(26), data.readUInt16LE(28)]).toEqual([512, 512]);
  }
  for (const z of WORLD_MAP_ZONES.filter(z => z.continent !== "아웃랜드")) {
    expect(royalTiles.some(t => z.rx >= t.rx && z.rx < t.rx + t.size &&
      z.ry >= t.ry && z.ry < t.ry + t.size), z.name).toBe(true);
  }
});

it("avoids red and black regions and reports an unreachable dangerous destination", async () => {
  const { findShortestWorldPath, WORLD_ZONE_BY_ID } = await import("@/lib/albion/world-map-data");
  const red = WORLD_MAP_ZONES.find(z => z.pvp === "red" && z.neighbors.length)!;
  expect(findShortestWorldPath(red.neighbors[0],red.id,true)).toBeNull();
  const blue = WORLD_MAP_ZONES.find(z => z.pvp === "blue" && z.neighbors.some(id => WORLD_ZONE_BY_ID.get(id)?.pvp === "blue"))!;
  const safe = blue.neighbors.find(id => WORLD_ZONE_BY_ID.get(id)?.pvp === "blue")!;
  expect(findShortestWorldPath(blue.id,safe,true)).toEqual([blue.id,safe]);
});
