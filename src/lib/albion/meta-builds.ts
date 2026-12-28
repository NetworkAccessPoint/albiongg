import { prisma } from "@/lib/db";
import gearKo from "./gear-ko.json";
import { weaponLabel } from "./gameinfo";
import { collectKillboardEvents, getLastCollectedAt } from "./killboard-collector";
import { estimateItemPrices } from "./market";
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
  scaleCounts: Record<MetaScale, number>;
  weaponLines: string[];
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
  if (
    /QUARTERSTAFF|COMBATSTAFF|DOUBLEBLADED|IRONCLAD|TWINSCYTHE|ROCKSTAFF/.test(
      id,
    )
  )
    return "쿼터스태프";
  if (/KNUCKLES|IRONGAUNTLETS/.test(id)) return "전투 장갑";
  if (/SHAPESHIFTER/.test(id)) return "변신 지팡이";
  return "기타";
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
    })
    .catch(() => []);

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

  function recordMatchup(winnerW: string | null, loserW: string | null) {
    if (
      !winnerW ||
      !loserW ||
      winnerW === loserW ||
      winnerW.includes("_TOOL_") ||
      loserW.includes("_TOOL_")
    ) {
      return;
    }
    let wMap = matchupMap.get(winnerW);
    if (!wMap) {
      wMap = new Map();
      matchupMap.set(winnerW, wMap);
    }
    const wEntry = wMap.get(loserW) ?? { wins: 0, losses: 0 };
    wEntry.wins++;
    wMap.set(loserW, wEntry);

    let lMap = matchupMap.get(loserW);
    if (!lMap) {
      lMap = new Map();
      matchupMap.set(loserW, lMap);
    }
    const lEntry = lMap.get(winnerW) ?? { wins: 0, losses: 0 };
    lEntry.losses++;
    lMap.set(winnerW, lEntry);
  }

  const buckets = new Map<string, Bucket>();
  let totalLoadouts = 0;

  function inc(map: Map<string, number>, code: string | null) {
    if (!code) return;
    map.set(code, (map.get(code) ?? 0) + 1);
  }

  for (const ev of filteredEvents) {
    // Record weapon vs weapon matchup
    recordMatchup(ev.killerWeapon, ev.victimWeapon);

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
            ].join("|");

      totalLoadouts++;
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

  const minMatches = mode === "weapon" ? 2 : 1;
  const lineSet = new Set<string>();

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
      const oppMap = matchupMap.get(b.weaponCode);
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
        metaScore,
        estimatedSilver: null as number | null,
        equipment,
        bestMatchups,
        worstMatchups,
        lastSeenAt: b.lastSeenAt,
      };
    })
    .sort((a, b) => b.metaScore - a.metaScore || b.matches - a.matches)
    .slice(0, 60);

  // Batch estimate T6 set silver cost for top 25 builds via AODP (cached 10m)
  const priceTargets = new Set<string>();
  for (const item of ranked.slice(0, 25)) {
    const eq = item.equipment;
    for (const slot of [
      eq.mainHand,
      eq.offHand,
      eq.head,
      eq.armor,
      eq.shoes,
      eq.cape,
    ]) {
      if (slot) priceTargets.add(toDefaultIconCode(slot.code));
    }
  }
  const priceMap = await estimateItemPrices(region, [...priceTargets]);
  for (const item of ranked.slice(0, 25)) {
    const eq = item.equipment;
    let sum = 0;
    let hits = 0;
    for (const slot of [
      eq.mainHand,
      eq.offHand,
      eq.head,
      eq.armor,
      eq.shoes,
      eq.cape,
    ]) {
      if (!slot) continue;
      const p = priceMap.get(toDefaultIconCode(slot.code));
      if (p && p > 0) {
        sum += p;
        hits++;
      }
    }
    if (hits >= 3) {
      item.estimatedSilver = sum;
    }
  }

  const lastTs = getLastCollectedAt(region) || Date.now();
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
    fetchedAt: new Date(lastTs).toISOString(),
    windowLabel,
    sampledEvents: filteredEvents.length,
    sampledLoadouts: totalLoadouts,
    scaleCounts,
    weaponLines: [...lineSet].sort((a, b) => a.localeCompare(b, "ko")),
    items: ranked,
  };
}
