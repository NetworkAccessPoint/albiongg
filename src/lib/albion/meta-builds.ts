import { z } from "zod";
import gearKo from "./gear-ko.json";
import { weaponLabel } from "./gameinfo";
import type { AlbionRegion } from "./types";

const GEAR_KO: Record<string, string> = gearKo;

const HOSTS: Record<AlbionRegion, string> = {
  asia: "gameinfo-sgp",
  europe: "gameinfo-ams",
  americas: "gameinfo",
};

const itemSchema = z
  .object({
    Type: z.string(),
    Quality: z.number().nullish(),
  })
  .nullish();

const equipmentSchema = z
  .object({
    MainHand: itemSchema,
    OffHand: itemSchema,
    Head: itemSchema,
    Armor: itemSchema,
    Shoes: itemSchema,
    Cape: itemSchema,
  })
  .nullish();

const fighterSchema = z.object({
  Id: z.string(),
  Name: z.string(),
  AverageItemPower: z.number().nullish(),
  Equipment: equipmentSchema,
});

const rawEventSchema = z.object({
  EventId: z.number().int().positive(),
  TimeStamp: z.string(),
  TotalVictimKillFame: z.number().nullish(),
  numberOfParticipants: z.number().int().nullish(),
  groupMemberCount: z.number().int().nullish(),
  Participants: z.array(z.unknown()).nullish(),
  GroupMembers: z.array(z.unknown()).nullish(),
  Killer: fighterSchema,
  Victim: fighterSchema,
});

type RawEvent = z.infer<typeof rawEventSchema>;

export type MetaScale = "all" | "solo" | "small_scale" | "zvz";
export type MetaViewMode = "weapon" | "full_build";
export type MetaSortKey = "score" | "matches" | "winRate" | "avgIp" | "avgFame";

export interface MetaEquipmentSummary {
  mainHand: { code: string; iconCode: string; label: string };
  offHand: { code: string; iconCode: string; label: string } | null;
  head: { code: string; iconCode: string; label: string } | null;
  armor: { code: string; iconCode: string; label: string } | null;
  shoes: { code: string; iconCode: string; label: string } | null;
  cape: { code: string; iconCode: string; label: string } | null;
}

export interface MetaBuildStat {
  id: string;
  weaponCode: string;
  weaponName: string;
  weaponLine: string;
  kills: number;
  deaths: number;
  matches: number;
  winRate: number; // 0..100
  pickRate: number; // 0..100
  avgIp: number | null;
  avgKillFame: number;
  metaScore: number;
  equipment: MetaEquipmentSummary;
  lastSeenAt: string;
}

export interface MetaBuildsPayload {
  region: AlbionRegion;
  scale: MetaScale;
  mode: MetaViewMode;
  fetchedAt: string;
  sampledEvents: number;
  sampledLoadouts: number;
  scaleCounts: Record<MetaScale, number>;
  weaponLines: string[];
  items: MetaBuildStat[];
}

function stripTierEnchant(code: string | null | undefined): string | null {
  if (!code) return null;
  const base = code.split("@")[0].replace(/^T\d+_/, "");
  return base || null;
}

function toIconCode(rawCode: string | null | undefined): string | null {
  if (!rawCode) return null;
  // Normalize to clean T6_ icon if valid, or keep observed tier without weird chars
  const cleaned = rawCode.split("@")[0];
  if (!/^[a-zA-Z0-9_-]+$/.test(cleaned)) return null;
  return cleaned;
}

function labelGear(stripped: string): string {
  if (Object.hasOwn(GEAR_KO, stripped)) return GEAR_KO[stripped];
  return weaponLabel(stripped);
}

function inferWeaponLine(code: string): string {
  const id = code.toUpperCase();
  if (/AXE|BEARPAWS|HALBERD|SCYTHE/.test(id)) return "도끼";
  if (/SWORD|CLAYMORE|CLEAVER|SCIMITAR/.test(id)) return "검";
  if (/DAGGER|CLAW|RAPIER|SICKLE/.test(id)) return "단검";
  if (/SPEAR|GLAIVE|TRIDENT|HARPOON/.test(id)) return "창";
  if (/BOW/.test(id) && !/CROSSBOW/.test(id)) return "활";
  if (/CROSSBOW/.test(id)) return "석궁";
  if (/FIRESTAFF|FIRE_RINGPAIR|INFERNO/.test(id)) return "화염 지팡이";
  if (/FROSTSTAFF|ICECRYSTAL|GLACIAL|ICEGAUNTLETS/.test(id)) return "냉기 지팡이";
  if (/CURSEDSTAFF|DEMONIC|SKULLORB/.test(id)) return "저주 지팡이";
  if (/HOLY|DIVINE/.test(id)) return "신성 지팡이";
  if (/NATURE|WILDSTAFF/.test(id)) return "자연 지팡이";
  if (/ARCANE|ENIGMATIC/.test(id)) return "비전 지팡이";
  if (/MACE|FLAIL|ROCKMACE/.test(id)) return "메이스";
  if (/HAMMER|RAM_KEEPER/.test(id)) return "해머";
  if (/QUARTERSTAFF|COMBATSTAFF|DOUBLEBLADED|IRONCLAD|TWINSCYTHE|ROCKSTAFF/.test(id))
    return "쿼터스태프";
  if (/KNUCKLES|IRONGAUNTLETS/.test(id)) return "전투 장갑";
  if (/SHAPESHIFTER/.test(id)) return "변신 지팡이";
  return "기타";
}

function classifyScale(e: RawEvent): Exclude<MetaScale, "all"> {
  const participants = Math.max(
    e.numberOfParticipants ?? 0,
    e.Participants?.length ?? 0,
    e.groupMemberCount ?? 0,
    e.GroupMembers?.length ?? 0,
    1,
  );
  if (participants <= 1) return "solo";
  if (participants <= 7) return "small_scale";
  return "zvz";
}

interface CacheEntry {
  fetchedAt: number;
  events: RawEvent[];
}

const CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const regionCache = new Map<AlbionRegion, CacheEntry>();

async function fetchEventsPage(
  region: AlbionRegion,
  offset: number,
): Promise<RawEvent[]> {
  const url = `https://${HOSTS[region]}.albiononline.com/api/gameinfo/events?limit=51&offset=${offset}`;
  const res = await fetch(url, {
    signal: AbortSignal.timeout(8000),
    redirect: "error",
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Gameinfo events HTTP ${res.status}`);
  const raw = (await res.json()) as unknown;
  if (!Array.isArray(raw)) return [];
  const parsed: RawEvent[] = [];
  for (const item of raw) {
    const ok = rawEventSchema.safeParse(item);
    if (ok.success) parsed.push(ok.data);
  }
  return parsed;
}

async function getRecentEvents(region: AlbionRegion): Promise<CacheEntry> {
  const cached = regionCache.get(region);
  const now = Date.now();
  if (cached && now - cached.fetchedAt < CACHE_TTL_MS && cached.events.length > 0) {
    return cached;
  }

  // Fetch 6 pages (~306 recent PvP events, ~600 player loadouts) in parallel
  const offsets = [0, 51, 102, 153, 204, 255];
  const results = await Promise.allSettled(
    offsets.map((offset) => fetchEventsPage(region, offset)),
  );

  const byId = new Map<number, RawEvent>();
  for (const r of results) {
    if (r.status !== "fulfilled") continue;
    for (const ev of r.value) {
      byId.set(ev.EventId, ev);
    }
  }

  const events = [...byId.values()].sort(
    (a, b) => Date.parse(b.TimeStamp) - Date.parse(a.TimeStamp),
  );

  if (events.length === 0 && cached) {
    return cached;
  }

  const entry: CacheEntry = { fetchedAt: now, events };
  regionCache.set(region, entry);
  return entry;
}

function topSlot(
  counts: Map<string, { count: number; iconCode: string }>,
): { code: string; iconCode: string; label: string } | null {
  let bestCode: string | null = null;
  let bestCount = 0;
  let bestIcon = "";
  for (const [code, info] of counts) {
    if (info.count > bestCount) {
      bestCount = info.count;
      bestCode = code;
      bestIcon = info.iconCode;
    }
  }
  if (!bestCode) return null;
  return {
    code: bestCode,
    iconCode: bestIcon,
    label: labelGear(bestCode),
  };
}

export async function getLiveMetaBuilds(
  region: AlbionRegion,
  scale: MetaScale = "all",
  mode: MetaViewMode = "weapon",
): Promise<MetaBuildsPayload> {
  const { fetchedAt, events } = await getRecentEvents(region);

  const scaleCounts: Record<MetaScale, number> = {
    all: events.length,
    solo: 0,
    small_scale: 0,
    zvz: 0,
  };

  const filteredEvents: RawEvent[] = [];
  for (const ev of events) {
    const evScale = classifyScale(ev);
    scaleCounts[evScale]++;
    if (scale === "all" || scale === evScale) {
      filteredEvents.push(ev);
    }
  }

  interface Bucket {
    id: string;
    weaponCode: string;
    weaponIcon: string;
    kills: number;
    deaths: number;
    ipSum: number;
    ipCount: number;
    fameSum: number;
    fameCount: number;
    offHands: Map<string, { count: number; iconCode: string }>;
    heads: Map<string, { count: number; iconCode: string }>;
    armors: Map<string, { count: number; iconCode: string }>;
    shoes: Map<string, { count: number; iconCode: string }>;
    capes: Map<string, { count: number; iconCode: string }>;
    lastSeenAt: string;
  }

  const buckets = new Map<string, Bucket>();
  let totalLoadouts = 0;

  function recordSlot(
    map: Map<string, { count: number; iconCode: string }>,
    rawType: string | null | undefined,
  ) {
    const stripped = stripTierEnchant(rawType);
    const icon = toIconCode(rawType);
    if (!stripped || !icon) return;
    const prev = map.get(stripped);
    if (prev) {
      prev.count++;
    } else {
      map.set(stripped, { count: 1, iconCode: icon });
    }
  }

  for (const ev of filteredEvents) {
    const participants: Array<{ fighter: RawEvent["Killer"]; isKill: boolean }> = [
      { fighter: ev.Killer, isKill: true },
      { fighter: ev.Victim, isKill: false },
    ];

    for (const { fighter, isKill } of participants) {
      const eq = fighter.Equipment;
      const mainRaw = eq?.MainHand?.Type;
      const weaponCode = stripTierEnchant(mainRaw);
      const weaponIcon = toIconCode(mainRaw);
      if (!weaponCode || !weaponIcon) continue;
      // Skip gathering tools from PvP combat build recommendations
      if (weaponCode.includes("_TOOL_")) continue;

      const offCode = stripTierEnchant(eq?.OffHand?.Type) ?? "";
      const headCode = stripTierEnchant(eq?.Head?.Type) ?? "";
      const armorCode = stripTierEnchant(eq?.Armor?.Type) ?? "";
      const shoesCode = stripTierEnchant(eq?.Shoes?.Type) ?? "";

      const key =
        mode === "weapon"
          ? weaponCode
          : [weaponCode, offCode, headCode, armorCode, shoesCode].join("|");

      totalLoadouts++;
      let bucket = buckets.get(key);
      if (!bucket) {
        bucket = {
          id: key,
          weaponCode,
          weaponIcon,
          kills: 0,
          deaths: 0,
          ipSum: 0,
          ipCount: 0,
          fameSum: 0,
          fameCount: 0,
          offHands: new Map(),
          heads: new Map(),
          armors: new Map(),
          shoes: new Map(),
          capes: new Map(),
          lastSeenAt: ev.TimeStamp,
        };
        buckets.set(key, bucket);
      }

      if (isKill) {
        bucket.kills++;
        if (typeof ev.TotalVictimKillFame === "number" && ev.TotalVictimKillFame > 0) {
          bucket.fameSum += ev.TotalVictimKillFame;
          bucket.fameCount++;
        }
      } else {
        bucket.deaths++;
      }

      if (
        typeof fighter.AverageItemPower === "number" &&
        Number.isFinite(fighter.AverageItemPower) &&
        fighter.AverageItemPower > 300
      ) {
        bucket.ipSum += fighter.AverageItemPower;
        bucket.ipCount++;
      }

      recordSlot(bucket.offHands, eq?.OffHand?.Type);
      recordSlot(bucket.heads, eq?.Head?.Type);
      recordSlot(bucket.armors, eq?.Armor?.Type);
      recordSlot(bucket.shoes, eq?.Shoes?.Type);
      recordSlot(bucket.capes, eq?.Cape?.Type);

      if (ev.TimeStamp > bucket.lastSeenAt) {
        bucket.lastSeenAt = ev.TimeStamp;
      }
    }
  }

  const minMatches = mode === "weapon" ? 2 : 1;
  const lineSet = new Set<string>();

  const items: MetaBuildStat[] = [...buckets.values()]
    .filter((b) => b.kills + b.deaths >= minMatches)
    .map((b) => {
      const matches = b.kills + b.deaths;
      const winRate = Math.round((b.kills / matches) * 1000) / 10;
      const pickRate =
        totalLoadouts > 0
          ? Math.round((matches / totalLoadouts) * 1000) / 10
          : 0;
      // Bayesian smoothed win rate * log2(matches + 1) to rank reliable meta builds above 1-game flukes
      const bayesianWr = (b.kills + 2.5) / (matches + 5);
      const metaScore = Math.round(bayesianWr * Math.log2(matches + 1) * 1000) / 10;
      const weaponLine = inferWeaponLine(b.weaponCode);
      lineSet.add(weaponLine);

      return {
        id: b.id,
        weaponCode: b.weaponCode,
        weaponName: weaponLabel(b.weaponCode),
        weaponLine,
        kills: b.kills,
        deaths: b.deaths,
        matches,
        winRate,
        pickRate,
        avgIp: b.ipCount > 0 ? Math.round(b.ipSum / b.ipCount) : null,
        avgKillFame:
          b.fameCount > 0 ? Math.round(b.fameSum / b.fameCount) : 0,
        metaScore,
        equipment: {
          mainHand: {
            code: b.weaponCode,
            iconCode: b.weaponIcon,
            label: weaponLabel(b.weaponCode),
          },
          offHand: topSlot(b.offHands),
          head: topSlot(b.heads),
          armor: topSlot(b.armors),
          shoes: topSlot(b.shoes),
          cape: topSlot(b.capes),
        },
        lastSeenAt: b.lastSeenAt,
      };
    })
    .sort((a, b) => b.metaScore - a.metaScore || b.matches - a.matches)
    .slice(0, 60);

  return {
    region,
    scale,
    mode,
    fetchedAt: new Date(fetchedAt).toISOString(),
    sampledEvents: filteredEvents.length,
    sampledLoadouts: totalLoadouts,
    scaleCounts,
    weaponLines: [...lineSet].sort((a, b) => a.localeCompare(b, "ko")),
    items,
  };
}
