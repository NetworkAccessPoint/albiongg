import outlandsMarkers from "./outlands-markers.json";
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

// Game world.xml positions share the terrain tile origin (512, 512) at zoom zero.
const royalScale = 1.45;

// Anchor both the terrain and the markers to Caerleon in the 512 × 580 view.
export function royalPoint(wx: number, wy: number) {
  return { rx: 251 + (wx - 28.21) * royalScale, ry: 256 - (wy + 288.95) * royalScale };
}

// Each level 3 tile covers 64 game units at 8 pixels per unit.
export const royalTiles = Array.from({ length: 49 }, (_, i) => {
  const x = 5 + i % 7, y = 9 + Math.floor(i / 7);
  return {
    src: `/game-assets/world/royal/${x}_${y}.webp`,
    size: 64 * royalScale,
    ...royalPoint(x * 64 - 512, 512 - y * 64),
  };
});

export const outlandsScale = 0.85;
export function outlandsPoint(wx: number, wy: number) {
  return { ox: 270 + (wx + 25) * outlandsScale, oy: 270 + (165 - wy) * outlandsScale };
}

function buildWorldZones(): WorldZoneDetail[] {
  const list = rawWorldZones as RawWorldZone[];

  const zones: WorldZoneDetail[] = list.map((z) => {
    const isCity = z.pvp === "city";
    const isRest = z.name.includes("Rest");
    const isCaerleon = z.name === "Caerleon";
    const sub = Number(z.id.slice(2)) || 0;

    const pois: string[] = [];
    if (z.continent === "아웃랜드") {
      pois.push(...((outlandsMarkers as Record<string, string[]>)[z.id] ?? []));
    } else if (isCity && !isRest) {
      pois.push("시장", "은행", "섬 상인", "여행 설계자");
      if (isCaerleon) pois.push("암시장");
      else if (z.name.includes("Portal")) pois.push("아웃랜드 포탈");
    } else if (isRest) {
      pois.push("블랙존 거점", "은행", "밀수꾼 시장");
    } else if (z.pvp === "red") {
      if (sub % 3 === 0) pois.push("세력 전초기지");
      if (sub % 4 === 1) pois.push("고정 던전");
    }

    const { rx, ry } = royalPoint(z.wx, z.wy);
    const { ox, oy } = outlandsPoint(z.wx, z.wy);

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
  avoidLethal = false,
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
      const zone = WORLD_ZONE_BY_ID.get(next);
      if (!zone || (avoidLethal && (zone.pvp === "red" || zone.pvp === "black"))) continue;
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
