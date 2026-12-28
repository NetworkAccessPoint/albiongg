import gearLabels from "./gear-ko.json";
import {
  extendedHistory,
  findPlayer,
  playerDetail,
  uniqueEvents,
  weaponLabel,
  type Equipment,
  type Fighter,
  type KillEvent,
  type PlayerDetail,
} from "./gameinfo";
import type {
  AlbionRegion,
  NormalizedCharacterSnapshot,
  NormalizedLoadoutUsage,
} from "./types";

const GEAR_NAMES: Record<string, string> = gearLabels;
const MAX_PG_INT = 2_147_483_647;

function clampPgInt(value: number | null | undefined): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return 0;
  return Math.min(MAX_PG_INT, Math.max(0, Math.round(value)));
}

function inferWeaponLine(code: string): string {
  if (/AXE|BEARPAWS|HALBERD|SCYTHE/.test(code)) return "도끼";
  if (/SWORD|CLAYMORE|GLAIVE/.test(code)) return "검";
  if (/DAGGER|CLAW|RAPIER/.test(code)) return "단검";
  if (/SPEAR/.test(code)) return "창";
  if (/BOW/.test(code)) return "활";
  if (/CROSSBOW/.test(code)) return "석궁";
  if (/FIRESTAFF|FIRE_RINGPAIR/.test(code)) return "화염 지팡이";
  if (/FROSTSTAFF|ICECRYSTAL/.test(code)) return "서리 지팡이";
  if (/CURSEDSTAFF/.test(code)) return "저주 지팡이";
  if (/HOLY/.test(code)) return "신성 지팡이";
  if (/NATURE/.test(code)) return "자연 지팡이";
  if (/ARCANE|ENIGMATICORB/.test(code)) return "비전 지팡이";
  if (/MACE/.test(code)) return "철퇴";
  if (/HAMMER/.test(code)) return "망치";
  if (/QUARTERSTAFF/.test(code)) return "쿼터스태프";
  if (/KNUCKLES/.test(code)) return "전투 장갑";
  if (/SHAPESHIFTER/.test(code)) return "변신 지팡이";
  return "기타";
}

function itemLabel(code?: string | null): string | null {
  if (!code) return null;
  const base = code.split("@")[0];
  const stripped = base.replace(/^T\d+_/, "");
  return (
    GEAR_NAMES[base] ??
    GEAR_NAMES[stripped] ??
    weaponLabel(code)
  );
}

function topEntry(counts: Map<string, number>): string | null {
  let best: string | null = null;
  let max = 0;
  for (const [k, v] of counts) {
    if (v > max) {
      max = v;
      best = k;
    }
  }
  return best;
}

export function buildLiveSnapshotFromGameinfo(
  region: AlbionRegion,
  person: Fighter,
  rawEvents: KillEvent[],
  fetchedAt: Date = new Date(),
  detail: PlayerDetail | null = null,
): NormalizedCharacterSnapshot {
  const events = uniqueEvents(rawEvents).filter(
    (e) => e.Killer.Id === person.Id || e.Victim.Id === person.Id,
  );

  let soloKills = 0;
  let smallScaleKills = 0;
  let zvzKills = 0;
  let deathsCount = 0;
  const partySizes: number[] = [];
  const activeDayKeys = new Set<string>();

  interface WeaponAccumulator {
    weaponId: string;
    weaponName: string;
    weaponLine: string;
    usageCount: number;
    killCount: number;
    deathCount: number;
    ipSum: number;
    ipCount: number;
    offhands: Map<string, number>;
    heads: Map<string, number>;
    chests: Map<string, number>;
    shoes: Map<string, number>;
    lastSeenAt: string | null;
  }

  const weaponMap = new Map<string, WeaponAccumulator>();

  for (const e of events) {
    const dayKey = e.TimeStamp.slice(0, 10);
    if (dayKey) activeDayKeys.add(dayKey);

    const isKill = e.Killer.Id === person.Id;
    const isDeath = e.Victim.Id === person.Id;

    if (isKill) {
      const partySize = Math.max(
        1,
        e.GroupMembers?.length ?? e.Participants?.length ?? 1,
      );
      partySizes.push(partySize);
      if (partySize === 1) soloKills += 1;
      else if (partySize <= 7) smallScaleKills += 1;
      else zvzKills += 1;
    }
    if (isDeath) {
      deathsCount += 1;
    }

    const wearer = [
      e.Killer,
      e.Victim,
      ...(e.Participants ?? []),
      ...(e.GroupMembers ?? []),
    ].find((p) => p.Id === person.Id && p.Equipment?.MainHand?.Type);

    const eq: Equipment | null | undefined = wearer?.Equipment;
    const rawWeaponCode = eq?.MainHand?.Type;
    if (!rawWeaponCode) continue;

    const normalizedWeaponId = rawWeaponCode
      .replace(/^T\d+_/, "")
      .replace(/@\d+$/, "");
    const label = weaponLabel(normalizedWeaponId);

    const acc = weaponMap.get(normalizedWeaponId) ?? {
      weaponId: normalizedWeaponId,
      weaponName: label,
      weaponLine: inferWeaponLine(normalizedWeaponId),
      usageCount: 0,
      killCount: 0,
      deathCount: 0,
      ipSum: 0,
      ipCount: 0,
      offhands: new Map<string, number>(),
      heads: new Map<string, number>(),
      chests: new Map<string, number>(),
      shoes: new Map<string, number>(),
      lastSeenAt: null,
    };

    acc.usageCount += 1;
    if (isKill) acc.killCount += 1;
    if (isDeath) acc.deathCount += 1;
    if (wearer?.AverageItemPower && wearer.AverageItemPower > 0) {
      acc.ipSum += wearer.AverageItemPower;
      acc.ipCount += 1;
    }
    const off = itemLabel(eq?.OffHand?.Type);
    if (off) acc.offhands.set(off, (acc.offhands.get(off) ?? 0) + 1);
    const head = itemLabel(eq?.Head?.Type);
    if (head) acc.heads.set(head, (acc.heads.get(head) ?? 0) + 1);
    const chest = itemLabel(eq?.Armor?.Type);
    if (chest) acc.chests.set(chest, (acc.chests.get(chest) ?? 0) + 1);
    const shoe = itemLabel(eq?.Shoes?.Type);
    if (shoe) acc.shoes.set(shoe, (acc.shoes.get(shoe) ?? 0) + 1);
    if (!acc.lastSeenAt || Date.parse(e.TimeStamp) > Date.parse(acc.lastSeenAt)) {
      acc.lastSeenAt = e.TimeStamp;
    }

    weaponMap.set(normalizedWeaponId, acc);
  }

  const totalWeaponEvents = [...weaponMap.values()].reduce(
    (sum, item) => sum + item.usageCount,
    0,
  );

  const loadouts: NormalizedLoadoutUsage[] = [...weaponMap.values()]
    .sort((a, b) => b.usageCount - a.usageCount)
    .slice(0, 6)
    .map((acc) => ({
      weaponId: acc.weaponId,
      weaponName: acc.weaponName,
      weaponLine: acc.weaponLine,
      usageCount: acc.usageCount,
      usageShare:
        totalWeaponEvents > 0
          ? Math.round((acc.usageCount / totalWeaponEvents) * 100) / 100
          : 0,
      killCount: acc.killCount,
      deathCount: acc.deathCount,
      avgItemPower:
        acc.ipCount > 0 ? Math.round(acc.ipSum / acc.ipCount) : null,
      primaryOffhand: topEntry(acc.offhands),
      primaryHead: topEntry(acc.heads),
      primaryChest: topEntry(acc.chests),
      primaryShoes: topEntry(acc.shoes),
      lastSeenAt: acc.lastSeenAt,
    }));

  const avgPartySize =
    partySizes.length > 0
      ? Math.round(
          (partySizes.reduce((a, b) => a + b, 0) / partySizes.length) * 10,
        ) / 10
      : null;

  const ls = detail?.LifetimeStatistics;
  const pveTotal = ls?.PvE?.Total ?? 0;
  const gatheringTotal = ls?.Gathering?.All?.Total ?? 0;
  const craftingTotal = ls?.Crafting?.Total ?? 0;
  const farmingFame = ls?.FarmingFame ?? 0;
  const fishingFame = ls?.FishingFame ?? 0;

  // Aggregate opponent weapons player killed vs died to
  const killedWeapons = new Map<string, number>();
  const diedToWeapons = new Map<string, number>();
  for (const e of events) {
    if (e.Killer.Id === person.Id) {
      const oppW = e.Victim.Equipment?.MainHand?.Type?.replace(/^T\d+_/, "").replace(/@\d+$/, "");
      if (oppW && !oppW.includes("_TOOL_")) {
        const label = weaponLabel(oppW);
        killedWeapons.set(label, (killedWeapons.get(label) ?? 0) + 1);
      }
    } else if (e.Victim.Id === person.Id) {
      const oppW = e.Killer.Equipment?.MainHand?.Type?.replace(/^T\d+_/, "").replace(/@\d+$/, "");
      if (oppW && !oppW.includes("_TOOL_")) {
        const label = weaponLabel(oppW);
        diedToWeapons.set(label, (diedToWeapons.get(label) ?? 0) + 1);
      }
    }
  }
  const topKilledWeapons = [...killedWeapons.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([weapon, count]) => ({ weapon, count }));
  const topDiedToWeapons = [...diedToWeapons.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([weapon, count]) => ({ weapon, count }));

  return {
    externalId: person.Id,
    name: person.Name,
    region,
    isFixture: false,
    fixtureNotice: null,
    source: "albion-gameinfo-api",
    sourceVersion: "gameinfo-live-v2",
    fetchedAt: fetchedAt.toISOString(),
    freshnessState: detail ? "fresh" : "partial",
    windowDays: 30,
    guild:
      person.GuildName && person.GuildId
        ? {
            externalId: person.GuildId,
            name: person.GuildName,
            region,
            allianceTag: detail?.AllianceName || null,
            memberCount: null,
            focusSummary: null,
            roleInGuild: null,
          }
        : null,
    combatSummary: {
      killFame: clampPgInt(detail?.KillFame ?? person.KillFame),
      deathFame: clampPgInt(detail?.DeathFame ?? person.DeathFame),
      pveFame: clampPgInt(pveTotal),
      gatheringFame: clampPgInt(gatheringTotal),
      soloKills,
      smallScaleKills,
      zvzKills,
      deathsCount,
      avgPartySize,
      activeDays14d: Math.min(30, activeDayKeys.size),
    },
    loadouts,
    missingFields: [
      "food_potion_history",
      "weapon_spec_levels",
      "zvz_attendance_logs",
    ],
    rawPayload: {
      sampledEvents: events.length,
      source: "albion-gameinfo-api",
      fameRatio: detail?.FameRatio ?? null,
      lifetime: {
        pveTotal,
        pveRoyal: ls?.PvE?.Royal ?? 0,
        pveOutlands: ls?.PvE?.Outlands ?? 0,
        pveAvalon: ls?.PvE?.Avalon ?? 0,
        pveMists: ls?.PvE?.Mists ?? 0,
        pveHellgate: ls?.PvE?.Hellgate ?? 0,
        pveCorrupted: ls?.PvE?.CorruptedDungeon ?? 0,
        gatheringTotal,
        craftingTotal,
        farmingFame,
        fishingFame,
      },
      topKilledWeapons,
      topDiedToWeapons,
    },
  };
}

export async function fetchLiveCharacterSnapshot(
  region: AlbionRegion,
  name: string,
): Promise<NormalizedCharacterSnapshot | null> {
  const person = await findPlayer(region, name);
  if (!person) return null;
  const [detail, hist] = await Promise.all([
    playerDetail(region, person.Id),
    extendedHistory(region, person),
  ]);
  return buildLiveSnapshotFromGameinfo(
    region,
    person,
    hist.events,
    new Date(),
    detail,
  );
}
