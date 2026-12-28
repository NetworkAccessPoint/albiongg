import { uniqueEvents, weaponLabel, type KillEvent, type Roster } from "./gameinfo";

export type BattleRole =
  | "탱커"
  | "힐러"
  | "지원"
  | "원딜"
  | "근딜"
  | "변신·기타";

export interface BattlePlayerRow {
  id: string;
  name: string;
  guild: string;
  alliance: string;
  weaponCode: string | null;
  weaponIcon: string | null;
  weaponName: string;
  role: BattleRole;
  ip: number | null;
  damage: number;
  heal: number;
  kills: number;
  deaths: number;
  killFame: number;
  deathFame: number;
}

export interface BattleGroupRow {
  name: string;
  alliance?: string;
  players: number;
  kills: number;
  deaths: number;
  avgIp: number | null;
  fame: number;
}

export interface BattleMvpCard {
  playerId: string;
  playerName: string;
  guild: string;
  alliance: string;
  weaponIcon: string | null;
  value: number;
}

export interface BattleAnalyticsResult {
  alliances: BattleGroupRow[];
  guilds: BattleGroupRow[];
  players: BattlePlayerRow[];
  mvps: {
    topKills: BattleMvpCard | null;
    topHeal: BattleMvpCard | null;
    topDamage: BattleMvpCard | null;
    topDeathFame: BattleMvpCard | null;
  };
}

function classifyBattleRole(weaponCode: string | null): BattleRole {
  if (!weaponCode) return "변신·기타";
  const w = weaponCode.toUpperCase();
  if (/HOLY|NATURE|DIVINE|WILDSTAFF/.test(w)) return "힐러";
  if (/ARCANE|ENIGMATIC/.test(w)) return "지원";
  if (/MACE|HAMMER|QUARTERSTAFF|FLAIL|RAM_KEEPER|ROCKMACE|COMBATSTAFF|DOUBLEBLADED|IRONCLAD|TWINSCYTHE|ROCKSTAFF/.test(w))
    return "탱커";
  if (/BOW|CROSSBOW|FIRESTAFF|FROSTSTAFF|CURSEDSTAFF|FIRE_RINGPAIR|ICECRYSTAL|GLACIAL|ICEGAUNTLETS|INFERNO|DEMONIC|SKULLORB/.test(w))
    return "원딜";
  if (/AXE|SWORD|DAGGER|SPEAR|KNUCKLES|CLAYMORE|CLEAVER|SCIMITAR|CLAW|RAPIER|SICKLE|GLAIVE|TRIDENT|HARPOON|HALBERD|SCYTHE|BEARPAWS|IRONGAUNTLETS/.test(w))
    return "근딜";
  return "변신·기타";
}

function stripWeapon(raw: string | null | undefined): string | null {
  if (!raw) return null;
  return raw.split("@")[0].replace(/^T\d+_/, "") || null;
}

function cleanIcon(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const cleaned = raw.split("@")[0];
  return /^[a-zA-Z0-9_-]+$/.test(cleaned) ? cleaned : null;
}

export function buildBattleAnalytics(
  events: KillEvent[],
  roster?: Roster,
): BattleAnalyticsResult {
  const distinct = uniqueEvents(events);

  interface PlayerAcc {
    id: string;
    name: string;
    guild: string;
    alliance: string;
    weaponRaw: string | null;
    ipSum: number;
    ipCount: number;
    damage: number;
    heal: number;
    kills: number;
    deaths: number;
    killFame: number;
    deathFame: number;
  }

  const map = new Map<string, PlayerAcc>();

  function getOrCreate(
    id: string,
    name: string,
    guild?: string | null,
    alliance?: string | null,
  ): PlayerAcc {
    let acc = map.get(id);
    if (!acc) {
      acc = {
        id,
        name,
        guild: guild || "무소속",
        alliance: alliance || "",
        weaponRaw: null,
        ipSum: 0,
        ipCount: 0,
        damage: 0,
        heal: 0,
        kills: 0,
        deaths: 0,
        killFame: 0,
        deathFame: 0,
      };
      map.set(id, acc);
    } else {
      if (acc.guild === "무소속" && guild) acc.guild = guild;
      if (!acc.alliance && alliance) acc.alliance = alliance;
    }
    return acc;
  }

  // Seed from official battle summary roster first (has exact kills/deaths even if >500 events)
  if (roster) {
    for (const r of roster) {
      const acc = getOrCreate(r.id, r.name, r.guildName, r.allianceName);
      acc.kills = r.kills;
      acc.deaths = r.deaths;
    }
  }

  // Enrich from killboard events (weapon, IP, damage, healing, kill/death fame)
  for (const ev of distinct) {
    const fame = ev.TotalVictimKillFame ?? 0;

    const killer = getOrCreate(
      ev.Killer.Id,
      ev.Killer.Name,
      ev.Killer.GuildName,
      ev.Killer.AllianceName,
    );
    if (!roster) killer.kills++;
    killer.killFame += fame;
    if (!killer.weaponRaw && ev.Killer.Equipment?.MainHand?.Type) {
      killer.weaponRaw = ev.Killer.Equipment.MainHand.Type;
    }
    if (ev.Killer.AverageItemPower && ev.Killer.AverageItemPower > 300) {
      killer.ipSum += ev.Killer.AverageItemPower;
      killer.ipCount++;
    }

    const victim = getOrCreate(
      ev.Victim.Id,
      ev.Victim.Name,
      ev.Victim.GuildName,
      ev.Victim.AllianceName,
    );
    if (!roster) victim.deaths++;
    victim.deathFame += fame;
    if (!victim.weaponRaw && ev.Victim.Equipment?.MainHand?.Type) {
      victim.weaponRaw = ev.Victim.Equipment.MainHand.Type;
    }
    if (ev.Victim.AverageItemPower && ev.Victim.AverageItemPower > 300) {
      victim.ipSum += ev.Victim.AverageItemPower;
      victim.ipCount++;
    }

    for (const part of ev.Participants ?? []) {
      const acc = getOrCreate(
        part.Id,
        part.Name,
        part.GuildName,
        part.AllianceName,
      );
      if (part.DamageDone && part.DamageDone > 0) {
        acc.damage += part.DamageDone;
      }
      if (part.SupportHealingDone && part.SupportHealingDone > 0) {
        acc.heal += part.SupportHealingDone;
      }
      if (!acc.weaponRaw && part.Equipment?.MainHand?.Type) {
        acc.weaponRaw = part.Equipment.MainHand.Type;
      }
      if (part.AverageItemPower && part.AverageItemPower > 300) {
        acc.ipSum += part.AverageItemPower;
        acc.ipCount++;
      }
    }
  }

  const players: BattlePlayerRow[] = [...map.values()]
    .map((p) => {
      const wCode = stripWeapon(p.weaponRaw);
      const wIcon = cleanIcon(p.weaponRaw);
      return {
        id: p.id,
        name: p.name,
        guild: p.guild,
        alliance: p.alliance,
        weaponCode: wCode,
        weaponIcon: wIcon,
        weaponName: wCode ? weaponLabel(wCode) : "장비 미확인",
        role: classifyBattleRole(wCode),
        ip: p.ipCount > 0 ? Math.round(p.ipSum / p.ipCount) : null,
        damage: Math.round(p.damage),
        heal: Math.round(p.heal),
        kills: p.kills,
        deaths: p.deaths,
        killFame: Math.round(p.killFame),
        deathFame: Math.round(p.deathFame),
      };
    })
    .sort((a, b) => b.kills - a.kills || b.damage - a.damage);

  // Aggregate Guilds & Alliances
  const guildMap = new Map<
    string,
    {
      name: string;
      alliance: string;
      players: number;
      kills: number;
      deaths: number;
      ipSum: number;
      ipCount: number;
      fame: number;
    }
  >();
  const allianceMap = new Map<
    string,
    {
      name: string;
      players: number;
      kills: number;
      deaths: number;
      ipSum: number;
      ipCount: number;
      fame: number;
    }
  >();

  for (const p of players) {
    const gKey = p.guild || "무소속";
    const g = guildMap.get(gKey) ?? {
      name: gKey,
      alliance: p.alliance,
      players: 0,
      kills: 0,
      deaths: 0,
      ipSum: 0,
      ipCount: 0,
      fame: 0,
    };
    g.players++;
    g.kills += p.kills;
    g.deaths += p.deaths;
    g.fame += p.killFame;
    if (p.ip) {
      g.ipSum += p.ip;
      g.ipCount++;
    }
    if (!g.alliance && p.alliance) g.alliance = p.alliance;
    guildMap.set(gKey, g);

    const aKey = p.alliance || "무연합";
    const a = allianceMap.get(aKey) ?? {
      name: aKey,
      players: 0,
      kills: 0,
      deaths: 0,
      ipSum: 0,
      ipCount: 0,
      fame: 0,
    };
    a.players++;
    a.kills += p.kills;
    a.deaths += p.deaths;
    a.fame += p.killFame;
    if (p.ip) {
      a.ipSum += p.ip;
      a.ipCount++;
    }
    allianceMap.set(aKey, a);
  }

  const guilds: BattleGroupRow[] = [...guildMap.values()]
    .map((g) => ({
      name: g.name,
      alliance: g.alliance,
      players: g.players,
      kills: g.kills,
      deaths: g.deaths,
      avgIp: g.ipCount > 0 ? Math.round(g.ipSum / g.ipCount) : null,
      fame: g.fame,
    }))
    .sort((a, b) => b.players - a.players || b.kills - a.kills);

  const alliances: BattleGroupRow[] = [...allianceMap.values()]
    .map((a) => ({
      name: a.name,
      players: a.players,
      kills: a.kills,
      deaths: a.deaths,
      avgIp: a.ipCount > 0 ? Math.round(a.ipSum / a.ipCount) : null,
      fame: a.fame,
    }))
    .sort((a, b) => b.players - a.players || b.kills - a.kills);

  function pickTop(
    selector: (p: BattlePlayerRow) => number,
  ): BattleMvpCard | null {
    let best: BattlePlayerRow | null = null;
    let bestVal = 0;
    for (const p of players) {
      const v = selector(p);
      if (v > bestVal) {
        bestVal = v;
        best = p;
      }
    }
    if (!best) return null;
    return {
      playerId: best.id,
      playerName: best.name,
      guild: best.guild,
      alliance: best.alliance,
      weaponIcon: best.weaponIcon,
      value: bestVal,
    };
  }

  return {
    alliances,
    guilds,
    players,
    mvps: {
      topKills: pickTop((p) => p.kills),
      topHeal: pickTop((p) => p.heal),
      topDamage: pickTop((p) => p.damage),
      topDeathFame: pickTop((p) => p.deathFame),
    },
  };
}
