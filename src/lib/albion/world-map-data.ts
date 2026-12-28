import rawWorldZones from "./world-zones.json";

export type ZonePvpColor = "city" | "blue" | "yellow" | "red" | "black";
export type ZoneBiome = "숲" | "늪" | "스텝" | "고원" | "산" | "안개";
export type ResourceType = "목재" | "섬유" | "가죽" | "석재" | "광석";

export interface WorldZoneDetail {
  id: string;
  name: string;
  continent: "로얄 대륙" | "아웃랜드" | "안개";
  biome: ZoneBiome;
  pvp: ZonePvpColor;
  tier: number;
  region: string;
  nearestCity: string;
  resources: Array<{ type: ResourceType; density: "주요" | "보통" | "적음" }>;
  faction: string;
  pois: string[];
  x: number; // 0..1000 map canvas coordinate
  y: number; // 0..560 map canvas coordinate
}

interface RawWorldZone {
  id: string;
  name: string;
  kind: "royal" | "black" | "brecilien";
  region: string;
}

const BIOME_BY_PREFIX: Record<string, ZoneBiome> = {
  "0": "늪",
  "1": "숲",
  "2": "스텝",
  "3": "고원",
  "4": "산",
  "5": "안개",
};

const CITY_BY_PREFIX: Record<string, string> = {
  "0": "테트포드",
  "1": "림허스트",
  "2": "브리지워치",
  "3": "마트록",
  "4": "포트 스털링",
  "5": "브레실리엔",
};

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

const FACTION_BY_BIOME: Record<ZoneBiome, string> = {
  숲: "키퍼 (Keeper)",
  늪: "언데드 (Undead)",
  스텝: "이단자 (Heretic)",
  고원: "모르가나 (Morgana)",
  산: "모르가나 · 언데드",
  안개: "아발론 · 안개 생물",
};

// Base anchor centers on our 1000x560 map canvas
const ROYAL_CENTERS: Record<string, { x: number; y: number }> = {
  "0": { x: 185, y: 240 }, // Thetford (West)
  "1": { x: 375, y: 315 }, // Lymhurst (East)
  "2": { x: 265, y: 425 }, // Bridgewatch (South)
  "3": { x: 165, y: 365 }, // Martlock (SW)
  "4": { x: 300, y: 145 }, // Fort Sterling (North)
  "5": { x: 465, y: 95 },  // Brecilien
};

const OUTLANDS_CENTERS: Record<string, { x: number; y: number }> = {
  "0": { x: 610, y: 255 }, // Thetford Outlands
  "1": { x: 865, y: 310 }, // Lymhurst Outlands
  "2": { x: 750, y: 435 }, // Bridgewatch Outlands
  "3": { x: 625, y: 390 }, // Martlock Outlands
  "4": { x: 765, y: 155 }, // Fort Sterling Outlands
};

function seeded(n: number): number {
  const x = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

const CITY_NAMES = new Set([
  "Thetford",
  "Lymhurst",
  "Bridgewatch",
  "Martlock",
  "Fort Sterling",
  "Caerleon",
  "Brecilien",
]);

function buildWorldZones(): WorldZoneDetail[] {
  const list = rawWorldZones as RawWorldZone[];
  return list.map((z, idx) => {
    const numId = Number(z.id) || idx;
    const prefix = z.id[0] ?? "0";
    const sub = Number(z.id.slice(2)) || 0;
    const biome = BIOME_BY_PREFIX[prefix] ?? "숲";
    const isCaerleon = z.name === "Caerleon";
    const isCity = CITY_NAMES.has(z.name) || z.name.includes("Portal");
    const isRest = z.name.includes("Rest");

    let continent: WorldZoneDetail["continent"] = "로얄 대륙";
    if (z.kind === "black") continent = "아웃랜드";
    else if (z.kind === "brecilien") continent = "안개";

    let pvp: ZonePvpColor = "yellow";
    let tier = 5;
    if (isCity || isRest) {
      pvp = "city";
      tier = 5;
    } else if (z.kind === "black") {
      pvp = "black";
      // Outlands zones span T5~T8 depending on depth (higher sub-index = deeper inner ring)
      if (sub >= 45) tier = 8;
      else if (sub >= 28) tier = 7;
      else if (sub >= 12) tier = 6;
      else tier = 5;
    } else if (z.kind === "brecilien") {
      pvp = "city";
      tier = 6;
    } else {
      // Royal Continent: Blue (T3-T4), Yellow (T5), Red (T6-T7 around Caerleon)
      if (sub >= 18) {
        pvp = "red";
        tier = sub >= 22 ? 7 : 6;
      } else if (sub >= 8) {
        pvp = "yellow";
        tier = 5;
      } else {
        pvp = "blue";
        tier = 4;
      }
    }

    const pois: string[] = [];
    if (isCity) {
      pois.push("시장", "은행", "섬 상인", "여행 설계자");
      if (isCaerleon) pois.push("암시장");
      else if (z.name.includes("Portal")) pois.push("아웃랜드 포탈");
    } else if (isRest) {
      pois.push("블랙존 거점", "은행", "밀수꾼 시장");
    } else if (pvp === "black") {
      if (tier >= 7 && sub % 3 === 0) pois.push("성 (Castle)");
      if (sub % 4 === 1) pois.push("성 전초기지");
      if (sub % 5 === 2) pois.push("밀수꾼의 아지트");
      if (tier >= 6 && sub % 3 === 2) pois.push("풍부한 자원 지대");
    } else if (pvp === "red") {
      if (sub % 3 === 0) pois.push("세력 전초기지");
      if (sub % 4 === 1) pois.push("고정 던전");
    }

    // Compute deterministic map coordinates
    let x = 270;
    let y = 280;
    if (isCaerleon) {
      x = 275;
      y = 280;
    } else if (continent === "안개") {
      x = 465;
      y = 95 + (idx % 2) * 24;
    } else if (continent === "로얄 대륙") {
      const c = ROYAL_CENTERS[prefix] ?? { x: 270, y: 280 };
      if (isCity) {
        x = c.x;
        y = c.y;
      } else {
        const angle = seeded(numId * 7) * Math.PI * 2;
        const r = pvp === "red" ? 28 + seeded(numId * 11) * 38 : 30 + seeded(numId * 13) * 65;
        const baseX = pvp === "red" ? 275 : c.x;
        const baseY = pvp === "red" ? 280 : c.y;
        x = Math.max(55, Math.min(455, Math.round(baseX + Math.cos(angle) * r)));
        y = Math.max(60, Math.min(505, Math.round(baseY + Math.sin(angle) * r)));
      }
    } else {
      // Outlands
      const c = OUTLANDS_CENTERS[prefix] ?? { x: 750, y: 290 };
      const angle = seeded(numId * 17) * Math.PI * 2;
      // Deeper tiers (T7-T8) cluster closer to center of Outlands (745, 290)
      const pull = tier >= 7 ? 0.55 : tier === 6 ? 0.28 : 0.05;
      const cx = c.x + (745 - c.x) * pull;
      const cy = c.y + (290 - c.y) * pull;
      const r = 18 + seeded(numId * 23) * (tier >= 7 ? 72 : 95);
      x = Math.max(525, Math.min(955, Math.round(cx + Math.cos(angle) * r)));
      y = Math.max(55, Math.min(510, Math.round(cy + Math.sin(angle) * r)));
    }

    return {
      id: z.id,
      name: z.name,
      continent,
      biome,
      pvp,
      tier,
      region: z.region,
      nearestCity: isCaerleon ? "칼레온" : (CITY_BY_PREFIX[prefix] ?? "칼레온"),
      resources: RESOURCES_BY_BIOME[biome],
      faction: FACTION_BY_BIOME[biome],
      pois,
      x,
      y,
    };
  });
}

export const WORLD_MAP_ZONES: WorldZoneDetail[] = buildWorldZones();

export function estimateHops(a: WorldZoneDetail, b: WorldZoneDetail): number {
  if (a.id === b.id) return 0;
  // Cross-continent travel via Royal Portal adds base portal hop
  const crossContinent = a.continent !== b.continent ? 2 : 0;
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const dist = Math.sqrt(dx * dx + dy * dy);
  return Math.max(1, Math.min(18, Math.round(dist / 42) + crossContinent));
}
