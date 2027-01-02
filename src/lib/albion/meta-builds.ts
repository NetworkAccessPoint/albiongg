import { itemSearchText } from "@/lib/albion/item-search";
import { inferWeaponLine } from "./weapon-line";
import { prisma } from "@/lib/db";
import gearKo from "./gear-ko.json";
import { weaponLabel } from "./gameinfo";
import { collectKillboardEvents } from "./killboard-collector";
import type { AlbionRegion } from "./types";

const GEAR_KO: Record<string, string> = gearKo;

export type MetaScale = "all" | "solo" | "small_scale" | "zvz";
export type MetaViewMode = "weapon" | "full_build";
export type MetaIpBracket = "all" | "low" | "mid" | "high";
export type MetaSortKey = "score" | "matches" | "winRate" | "avgIp" | "avgFame";

export interface MetaEquipmentSummary {
  mainHand: { code: string; iconCode: string; label: string };
  offHand: { code: string; iconCode: string; label: string } | null;
  head: { code: string; iconCode: string; label: string } | null;
  armor: { code: string; iconCode: string; label: string } | null;
  shoes: { code: string; iconCode: string; label: string } | null;
  cape: { code: string; iconCode: string; label: string } | null;
}

export interface WeaponMatchupStat {
  opponentWeaponCode: string;
  opponentWeaponName: string;
  opponentIconCode: string;
  wins: number;
  losses: number;
  matches: number;
  winRate: number;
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
  sampleLabel: string;
  estimatedSilver: number | null;
  equipment: MetaEquipmentSummary;
  bestMatchups: WeaponMatchupStat[];
  worstMatchups: WeaponMatchupStat[];
  lastSeenAt: string;
}

export interface MetaBuildsPayload {
  region: AlbionRegion;
  scale: MetaScale;
  mode: MetaViewMode;
  ipBracket: MetaIpBracket;
  fetchedAt: string;
  windowLabel: string;
  sampledEvents: number;
  sampledLoadouts: number;
  periods: { start: string; split: string; end: string; previous: number; recent: number };
  gearStats: {
    slot: string; code: string; label: string; matches: number; kills: number;
    winRate: number; pickRate: number; winChange: number | null; pickChange: number | null;
    previous: number; recent: number;
  }[];
  scaleCounts: Record<MetaScale, number>;
  weaponLines: string[];
  total: number;
  items: MetaBuildStat[];
}

function labelGear(stripped: string): string {
  if (Object.hasOwn(GEAR_KO, stripped)) return GEAR_KO[stripped];
  return weaponLabel(stripped);
}

function toDefaultIconCode(stripped: string): string {
  if (/^T\d+_/.test(stripped)) return stripped;
  return `T6_${stripped}`;
}

function matchesIpBracket(
  ip: number | null,
  bracket: MetaIpBracket,
): boolean {
  if (bracket === "all") return true;
  if (ip === null) return false;
  if (bracket === "low") return ip < 1100;
  if (bracket === "mid") return ip >= 1100 && ip < 1300;
  return ip >= 1300;
}

function topSlot(
  counts: Map<string, number>,
): { code: string; iconCode: string; label: string } | null {
  let bestCode: string | null = null;
  let bestCount = 0;
  for (const [code, count] of counts) {
    if (count > bestCount) {
      bestCount = count;
      bestCode = code;
    }
  }
  if (!bestCode) return null;
  return {
    code: bestCode,
    iconCode: toDefaultIconCode(bestCode),
    label: labelGear(bestCode),
  };
}

export async function getLiveMetaBuilds(
  region: AlbionRegion,
  scale: MetaScale = "all",
  mode: MetaViewMode = "weapon",
  ipBracket: MetaIpBracket = "all",
  filters: { q?: string; line?: string; sort?: MetaSortKey; page?: number } = {},
): Promise<MetaBuildsPayload> {
  // Ensure fresh events are ingested into Postgres (throttled to 5 min/region)
  await collectKillboardEvents(region).catch(() => 0);

  const cutoff = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000);
  const events = await prisma.killboardEvent
    .findMany({
      where: {
        region,
        timestamp: { gte: cutoff },
      },
      orderBy: { timestamp: "desc" },
      take: 8000,
    });

  const scaleCounts: Record<MetaScale, number> = {
    all: events.length,
    solo: 0,
    small_scale: 0,
    zvz: 0,
  };

  const filteredEvents = [];
  for (const ev of events) {
    if (
      ev.scale === "solo" ||
      ev.scale === "small_scale" ||
      ev.scale === "zvz"
    ) {
      scaleCounts[ev.scale]++;
    }
    if (scale === "all" || ev.scale === scale) {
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
    offHands: Map<string, number>;
    heads: Map<string, number>;
    armors: Map<string, number>;
    shoes: Map<string, number>;
    capes: Map<string, number>;
    lastSeenAt: string;
  }

  // Matchup map: weaponCode -> opponentWeaponCode -> { wins, losses }
  const matchupMap = new Map<
    string,
    Map<string, { wins: number; losses: number }>
  >();

  const buckets = new Map<string, Bucket>();
  let totalLoadouts = 0;
  let sampledEvents = 0;

  function inc(map: Map<string, number>, code: string | null) {
    if (!code) return;
    map.set(code, (map.get(code) ?? 0) + 1);
  }

  const startTime = filteredEvents.at(-1)?.timestamp.getTime() ?? 0;
  const endTime = filteredEvents[0]?.timestamp.getTime() ?? 0;
  const split = Math.floor((startTime + endTime) / 2);
  const periods = {
    start: new Date(startTime).toISOString(), split: new Date(split).toISOString(),
    end: new Date(endTime).toISOString(), previous: 0, recent: 0,
  };
  const gear = new Map<string, {
    slot: string; code: string; recent: number; previous: number; recentKills: number; previousKills: number;
  }>();

  for (const ev of filteredEvents) {
    let counted = false;

    const sides = [
      {
        isKill: true,
        weapon: ev.killerWeapon,
        offhand: ev.killerOffhand,
        head: ev.killerHead,
        armor: ev.killerArmor,
        shoes: ev.killerShoes,
        cape: ev.killerCape,
        icon: ev.killerIcon,
        ip: ev.killerIp,
      },
      {
        isKill: false,
        weapon: ev.victimWeapon,
        offhand: ev.victimOffhand,
        head: ev.victimHead,
        armor: ev.victimArmor,
        shoes: ev.victimShoes,
        cape: ev.victimCape,
        icon: ev.victimIcon,
        ip: ev.victimIp,
      },
    ];

    const tsIso = ev.timestamp.toISOString();

    for (const s of sides) {
      if (!s.weapon || s.weapon.includes("_TOOL_")) continue;
      if (!matchesIpBracket(s.ip, ipBracket)) continue;

      const key =
        mode === "weapon"
          ? s.weapon
          : [
              s.weapon,
              s.offhand ?? "",
              s.head ?? "",
              s.armor ?? "",
              s.shoes ?? "",
              s.cape ?? "",
            ].join("|");

      if (!counted) sampledEvents++;
      counted = true;
      const opponent = s.isKill ? ev.victimWeapon : ev.killerWeapon;
      if (opponent && opponent !== s.weapon && !opponent.includes("_TOOL_")) {
        const pairs = matchupMap.get(key) ?? new Map<string, { wins: number; losses: number }>();
        const record = pairs.get(opponent) ?? { wins: 0, losses: 0 };
        if (s.isKill) record.wins++;
        else record.losses++;
        pairs.set(opponent, record);
        matchupMap.set(key, pairs);
      }
      totalLoadouts++;
      const period = ev.timestamp.getTime() >= split ? "recent" : "previous";
      periods[period]++;
      for (const [slot, code] of Object.entries({
        주무기: s.weapon, 보조무기: s.offhand, 머리: s.head, 갑옷: s.armor, 신발: s.shoes, 망토: s.cape,
      })) {
        if (!code) continue;
        const id = slot + ":" + code;
        const stat = gear.get(id) ?? { slot, code, recent: 0, previous: 0, recentKills: 0, previousKills: 0 };
        stat[period]++;
        if (s.isKill) stat[period === "recent" ? "recentKills" : "previousKills"]++;
        gear.set(id, stat);
      }
      let bucket = buckets.get(key);
      if (!bucket) {
        bucket = {
          id: key,
          weaponCode: s.weapon,
          weaponIcon: s.icon ?? toDefaultIconCode(s.weapon),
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
          lastSeenAt: tsIso,
        };
        buckets.set(key, bucket);
      }

      if (s.isKill) {
        bucket.kills++;
        if (ev.totalKillFame > 0) {
          bucket.fameSum += ev.totalKillFame;
          bucket.fameCount++;
        }
      } else {
        bucket.deaths++;
      }

      if (s.ip && s.ip > 300) {
        bucket.ipSum += s.ip;
        bucket.ipCount++;
      }

      inc(bucket.offHands, s.offhand);
      inc(bucket.heads, s.head);
      inc(bucket.armors, s.armor);
      inc(bucket.shoes, s.shoes);
      inc(bucket.capes, s.cape);

      if (tsIso > bucket.lastSeenAt) {
        bucket.lastSeenAt = tsIso;
      }
    }
  }

  const percent = (fraction: number) => Math.round(fraction * 1000) / 10;
  const gearStats = Array.from(gear.values(), ({ slot, code, recent, previous, recentKills, previousKills }) => {
    const matches = recent + previous;
    const kills = recentKills + previousKills;
    const compare = recent >= 10 && previous >= 10;
    return {
      slot, code, label: labelGear(code), matches, kills, previous, recent,
      winRate: percent(kills / matches), pickRate: percent(matches / totalLoadouts),
      winChange: compare ? percent(recentKills / recent - previousKills / previous) : null,
      pickChange: compare ? percent(recent / periods.recent - previous / periods.previous) : null,
    };
  }).sort((a, b) => b.matches - a.matches || a.code.localeCompare(b.code));

  const minMatches = mode === "weapon" ? 2 : 1;
  const lineSet = new Set<string>();

  const q = filters.q?.trim().toLowerCase();
  const ranked = [...buckets.values()]
    .filter((b) => b.kills + b.deaths >= minMatches)
    .map((b) => {
      const matches = b.kills + b.deaths;
      const winRate = Math.round((b.kills / matches) * 1000) / 10;
      const pickRate =
        totalLoadouts > 0
          ? Math.round((matches / totalLoadouts) * 1000) / 10
          : 0;
      const bayesianWr = (b.kills + 2.5) / (matches + 5);
      const metaScore =
        Math.round(bayesianWr * Math.log2(matches + 1) * 1000) / 10;
      const weaponLine = inferWeaponLine(b.weaponCode);
      lineSet.add(weaponLine);

      // Compute best/worst matchups for this weapon
      const oppMap = matchupMap.get(b.id);
      const allMatchups: WeaponMatchupStat[] = oppMap
        ? [...oppMap.entries()]
            .filter(([, v]) => v.wins + v.losses >= 2)
            .map(([oppCode, v]) => {
              const m = v.wins + v.losses;
              return {
                opponentWeaponCode: oppCode,
                opponentWeaponName: weaponLabel(oppCode),
                opponentIconCode: toDefaultIconCode(oppCode),
                wins: v.wins,
                losses: v.losses,
                matches: m,
                winRate: Math.round((v.wins / m) * 1000) / 10,
              };
            })
        : [];

      const bestMatchups = [...allMatchups]
        .filter((m) => m.winRate >= 55)
        .sort((a, b2) => b2.winRate - a.winRate || b2.matches - a.matches)
        .slice(0, 4);

      const worstMatchups = [...allMatchups]
        .filter((m) => m.winRate <= 45)
        .sort((a, b2) => a.winRate - b2.winRate || b2.matches - a.matches)
        .slice(0, 4);

      const equipment: MetaEquipmentSummary = {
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
      };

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
        sampleLabel: matches < 10 ? "표본 부족" : matches < 30 ? "표본 보통" : "표본 30건 이상",
        metaScore,
        estimatedSilver: null as number | null,
        equipment,
        bestMatchups,
        worstMatchups,
        lastSeenAt: b.lastSeenAt,
      };
    })
    .filter(item => (!filters.line || filters.line === "all" || filters.line === item.weaponLine) &&
      (!q || [item.weaponLine, ...Object.values(item.equipment).map(slot => itemSearchText(slot?.label ?? ""))].join(" ").toLowerCase().includes(q)))
    .sort((a, b) => {
      const key = filters.sort === "score" || !filters.sort ? "metaScore" : filters.sort === "avgFame" ? "avgKillFame" : filters.sort;
      if (key === "winRate" || key === "metaScore") {
        const group = Number(b.matches >= 10) - Number(a.matches >= 10);
        if (group) return group;
      }
      return (b[key] ?? 0) - (a[key] ?? 0) || b.matches - a.matches || a.id.localeCompare(b.id);
    });
  const start = ((filters.page ?? 1) - 1) * 60;

  const lastTs = events[0]?.timestamp;
  const oldest = events[events.length - 1]?.timestamp;
  const spanHours = oldest
    ? Math.max(1, Math.round((Date.now() - oldest.getTime()) / 3_600_000))
    : 1;
  const windowLabel =
    spanHours >= 24
      ? `최근 ${Math.round(spanHours / 24)}일 누적`
      : `최근 ${spanHours}시간 누적`;

  return {
    region,
    scale,
    mode,
    ipBracket,
    fetchedAt: lastTs?.toISOString() ?? "",
    windowLabel,
    sampledEvents,
    sampledLoadouts: totalLoadouts,
    periods, gearStats,
    scaleCounts,
    weaponLines: [...lineSet].sort((a, b) => a.localeCompare(b, "ko")),
    total: ranked.length,
    items: ranked.slice(start, start + 60),
  };
}
