import rawWorldZones from "./world-zones.json";

export type ZonePvpColor = "city" | "blue" | "yellow" | "red" | "black";
export type ZoneBiome = "숲" | "늪" | "스텝" | "고원" | "산" | "안개";
export type ResourceType = "목재" | "섬유" | "가죽" | "석재" | "광석";

export interface WorldZoneDetail {
  id: string;
  name: string;
  continent: "로얄 대륙" | "아웃랜드";
  biome: ZoneBiome;
  pvp: ZonePvpColor;
  tier: number;
  region: string;
  nearestCity: string;
  resources: Array<{ type: ResourceType; density: "주요" | "보통" | "적음" }>;
  faction: string;
  pois: string[];
  /** Official Albion world.xml coordinates */
  wx: number;
  wy: number;
  /** Calibrated SVG coordinates on each continent view (512x580 for Royal, 540x540 for Outlands) */
  rx: number;
  ry: number;
  ox: number;
  oy: number;
  /** Official connected neighbor zone IDs from world.xml */
  neighbors: string[];
}

interface RawWorldZone {
  id: string;
  name: string;
  kind: "royal" | "black";
  continent: "로얄 대륙" | "아웃랜드";
  biome: ZoneBiome;
  pvp: ZonePvpColor;
  tier: number;
  faction: string;
  region: string;
  nearestCity: string;
  wx: number;
  wy: number;
  neighbors: string[];
}

const RESOURCES_BY_BIOME: Record<
  ZoneBiome,
  Array<{ type: ResourceType; density: "주요" | "보통" | "적음" }>
> = {
  숲: [
    { type: "목재", density: "주요" },
    { type: "가죽", density: "보통" },
    { type: "석재", density: "적음" },
  ],
  늪: [
    { type: "섬유", density: "주요" },
    { type: "목재", density: "보통" },
    { type: "가죽", density: "적음" },
  ],
  스텝: [
    { type: "가죽", density: "주요" },
    { type: "섬유", density: "보통" },
    { type: "광석", density: "적음" },
  ],
  고원: [
    { type: "석재", density: "주요" },
    { type: "광석", density: "보통" },
    { type: "목재", density: "적음" },
  ],
  산: [
    { type: "광석", density: "주요" },
    { type: "석재", density: "보통" },
    { type: "섬유", density: "적음" },
  ],
  안개: [
    { type: "섬유", density: "주요" },
    { type: "목재", density: "보통" },
    { type: "광석", density: "보통" },
  ],
};

// Portal warp pairs linking Royal Cities <-> Outlands Portal Towns
const PORTAL_PAIRS: Array<[string, string]> = [
  ["0000", "0301"], // Thetford <-> Thetford Portal
  ["1000", "1301"], // Lymhurst <-> Lymhurst Portal
  ["2000", "2301"], // Bridgewatch <-> Bridgewatch Portal
  ["3004", "3301"], // Martlock <-> Martlock Portal
  ["4000", "4301"], // Fort Sterling <-> Fort Sterling Portal
];

function buildWorldZones(): WorldZoneDetail[] {
  const list = rawWorldZones as RawWorldZone[];

  const zones: WorldZoneDetail[] = list.map((z) => {
    const isCity = z.pvp === "city";
    const isRest = z.name.includes("Rest");
    const isCaerleon = z.name === "Caerleon";
    const sub = Number(z.id.slice(2)) || 0;

    const pois: string[] = [];
    if (isCity && !isRest) {
      pois.push("시장", "은행", "섬 상인", "여행 설계자");
      if (isCaerleon) pois.push("암시장");
      else if (z.name.includes("Portal")) pois.push("아웃랜드 포탈");
    } else if (isRest) {
      pois.push("블랙존 거점", "은행", "밀수꾼 시장");
    } else if (z.pvp === "black") {
      if (z.tier >= 7 && sub % 3 === 0) pois.push("성 (Castle)");
      if (sub % 4 === 1) pois.push("성 전초기지");
      if (sub % 5 === 2) pois.push("밀수꾼의 아지트");
      if (z.tier >= 6 && sub % 3 === 2) pois.push("풍부한 자원 지대");
    } else if (z.pvp === "red") {
      if (sub % 3 === 0) pois.push("세력 전초기지");
      if (sub % 4 === 1) pois.push("고정 던전");
    }

    // Calibrated pixel coordinates on Royal Continent view (512 x 580 crop of 512x1024 worldmap.webp, y=444..1024)
    // Anchored directly to Caerleon (wx=28.21, wy=-288.95) -> (px=251, py=700 -> crop y=256)
    const rx = Math.round((251 + (z.wx - 28.21) * 1.45) * 10) / 10;
    const ry = Math.round((256 - (z.wy + 288.95) * 1.45) * 10) / 10;

    // Calibrated coordinates on Outlands full continent view (540 x 540)
    // Official Outlands bounds: wx in [-258, 206], wy in [-60, 409]
    const ox = Math.round((28 + ((z.wx + 260) / 470) * 484) * 10) / 10;
    const oy = Math.round((512 - ((z.wy + 62) / 475) * 484) * 10) / 10;

    return {
      id: z.id,
      name: z.name,
      continent: z.continent,
      biome: z.biome,
      pvp: z.pvp,
      tier: z.tier,
      region: z.region,
      nearestCity: z.nearestCity,
      resources: RESOURCES_BY_BIOME[z.biome] ?? RESOURCES_BY_BIOME["고원"],
      faction: z.faction,
      pois,
      wx: z.wx,
      wy: z.wy,
      rx,
      ry,
      ox,
      oy,
      neighbors: [...z.neighbors],
    };
  });

  // Add bidirectional Royal City <-> Outlands Portal links for cross-continent BFS
  const byId = new Map(zones.map((z) => [z.id, z]));
  for (const [a, b] of PORTAL_PAIRS) {
    const za = byId.get(a);
    const zb = byId.get(b);
    if (za && zb) {
      if (!za.neighbors.includes(b)) za.neighbors.push(b);
      if (!zb.neighbors.includes(a)) zb.neighbors.push(a);
    }
  }

  return zones;
}

export const WORLD_MAP_ZONES: WorldZoneDetail[] = buildWorldZones();
export const WORLD_ZONE_BY_ID = new Map(
  WORLD_MAP_ZONES.map((z) => [z.id, z]),
);

/** Compute REAL BFS shortest path along official world.xml road connections */
export function findShortestWorldPath(
  originId: string,
  targetId: string,
): string[] | null {
  if (originId === targetId) return [originId];
  const visited = new Set<string>([originId]);
  const parent = new Map<string, string>();
  const queue: string[] = [originId];

  while (queue.length > 0) {
    const cur = queue.shift()!;
    const z = WORLD_ZONE_BY_ID.get(cur);
    if (!z) continue;
    for (const next of z.neighbors) {
      if (visited.has(next)) continue;
      visited.add(next);
      parent.set(next, cur);
      if (next === targetId) {
        const path: string[] = [targetId];
        let p: string | undefined = cur;
        while (p) {
          path.push(p);
          p = parent.get(p);
        }
        return path.reverse();
      }
      queue.push(next);
    }
  }
  return null;
}

/** Precompute exact BFS hop distances from an origin zone to all reachable zones */
export function computeAllHopsFrom(originId: string): Map<string, number> {
  const dist = new Map<string, number>([[originId, 0]]);
  const queue: string[] = [originId];
  while (queue.length > 0) {
    const cur = queue.shift()!;
    const d = dist.get(cur)!;
    const z = WORLD_ZONE_BY_ID.get(cur);
    if (!z) continue;
    for (const next of z.neighbors) {
      if (!dist.has(next)) {
        dist.set(next, d + 1);
        queue.push(next);
      }
    }
  }
  return dist;
}
