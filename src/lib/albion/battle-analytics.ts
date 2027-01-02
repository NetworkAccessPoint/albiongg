import { buildReplayEvents, type ReplayEvent } from "./battle-replay";
import {
  uniqueEvents,
  weaponLabel,
  type Equipment,
  type KillEvent,
  type Roster,
} from "./gameinfo";

export type BattleRole =
  | "탱커"
  | "힐러"
  | "지원"
  | "원딜"
  | "근딜"
  | "변신·기타";

export interface GearSlotIcon {
  icon: string;
  tierLabel: string;
}

export interface PlayerGear6 {
  mainHand: GearSlotIcon | null;
  offHand: GearSlotIcon | null;
  head: GearSlotIcon | null;
  armor: GearSlotIcon | null;
  shoes: GearSlotIcon | null;
  cape: GearSlotIcon | null;
}

export interface BattlePlayerRow {
  id: string;
  name: string;
  guild: string;
  alliance: string;
  side: "A" | "B" | "C";
  weaponCode: string | null;
  weaponIcon: string | null;
  weaponName: string;
  gear: PlayerGear6;
  role: BattleRole;
  ip: number | null;
  damage: number;
  heal: number;
  kills: number;
  deaths: number;
  assists: number;
  kd: number;
  killFame: number;
  deathFame: number;
}

export interface BattleGroupRow {
  name: string;
  alliance?: string;
  side: "A" | "B" | "C";
  players: number;
  kills: number;
  deaths: number;
  kd: number;
  avgIp: number | null;
  fame: number;
}

export interface BattleSideSummary {
  side: "A" | "B" | "C";
  label: string;
  topGroups: string[];
  players: number;
  kills: number;
  deaths: number;
  avgIp: number | null;
  fame: number;
}

export interface BattleTimelineBucket {
  minute: number;
  label: string;
  sideAKills: number;
  sideBKills: number;
  otherKills: number;
  cumA: number;
  cumB: number;
}

export interface DetailedKillItem {
  eventId: number;
  timestamp: string;
  killFame: number;
  killer: {
    name: string;
    guild: string;
    alliance: string;
    ip: number | null;
    side: "A" | "B" | "C";
    gear: PlayerGear6;
  };
  victim: {
    name: string;
    guild: string;
    alliance: string;
    ip: number | null;
    side: "A" | "B" | "C";
    gear: PlayerGear6;
  };
  assistCount: number;
  assists: Array<{
    name: string;
    guild: string;
    damage: number;
    heal: number;
    weaponIcon: string | null;
  }>;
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
  durationMinutes: number;
  totalEventsParsed: number;
  sides: BattleSideSummary[];
  timeline: BattleTimelineBucket[];
  alliances: BattleGroupRow[];
  guilds: BattleGroupRow[];
  players: BattlePlayerRow[];
  killFeed: DetailedKillItem[];
  replay: ReplayEvent[];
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
  if (
    /MACE|HAMMER|QUARTERSTAFF|FLAIL|RAM_KEEPER|ROCKMACE|COMBATSTAFF|DOUBLEBLADED|IRONCLAD|TWINSCYTHE|ROCKSTAFF/.test(
      w,
    )
  )
    return "탱커";
  if (
    /BOW|CROSSBOW|FIRESTAFF|FROSTSTAFF|CURSEDSTAFF|FIRE_RINGPAIR|ICECRYSTAL|GLACIAL|ICEGAUNTLETS|INFERNO|DEMONIC|SKULLORB/.test(
      w,
    )
  )
    return "원딜";
  if (
    /AXE|SWORD|DAGGER|SPEAR|KNUCKLES|CLAYMORE|CLEAVER|SCIMITAR|CLAW|RAPIER|SICKLE|GLAIVE|TRIDENT|HARPOON|HALBERD|SCYTHE|BEARPAWS|IRONGAUNTLETS/.test(
      w,
    )
  )
    return "근딜";
  return "변신·기타";
}

function stripWeapon(raw: string | null | undefined): string | null {
  if (!raw) return null;
  return raw.split("@")[0].replace(/^T\d+_/, "") || null;
}

function parseSlot(raw: string | null | undefined): GearSlotIcon | null {
  if (!raw) return null;
  const parts = raw.split("@");
  const base = parts[0];
  if (!/^[a-zA-Z0-9_-]+$/.test(base)) return null;
  const m = /^T(\d+)_/.exec(base);
  const tier = m ? m[1] : "";
  const ench = parts[1] && /^\d+$/.test(parts[1]) ? parts[1] : "0";
  const icon = ench !== "0" ? `${base}@${ench}` : base;
  return {
    icon,
    tierLabel: tier ? `${tier}.${ench}` : "",
  };
}

function extractGear6(eq: Equipment | null | undefined): PlayerGear6 {
  if (!eq) {
    return {
      mainHand: null,
      offHand: null,
      head: null,
      armor: null,
      shoes: null,
      cape: null,
    };
  }
  return {
    mainHand: parseSlot(eq.MainHand?.Type),
    offHand: parseSlot(eq.OffHand?.Type),
    head: parseSlot(eq.Head?.Type),
    armor: parseSlot(eq.Armor?.Type),
    shoes: parseSlot(eq.Shoes?.Type),
    cape: parseSlot(eq.Cape?.Type),
  };
}

function mergeGear(target: PlayerGear6, incoming: Equipment | null | undefined) {
  if (!incoming) return;
  if (!target.mainHand) target.mainHand = parseSlot(incoming.MainHand?.Type);
  if (!target.offHand) target.offHand = parseSlot(incoming.OffHand?.Type);
  if (!target.head) target.head = parseSlot(incoming.Head?.Type);
  if (!target.armor) target.armor = parseSlot(incoming.Armor?.Type);
  if (!target.shoes) target.shoes = parseSlot(incoming.Shoes?.Type);
  if (!target.cape) target.cape = parseSlot(incoming.Cape?.Type);
}

function groupTag(guild: string, alliance: string): string {
  return alliance ? `[${alliance}]` : guild || "무소속";
}

/**
 * Partition alliances/guilds into Side A vs Side B (plus optional Side C)
 * using actual kill hostilities and co-assist alliances from killboard events.
 */
function assignSides(
  distinct: KillEvent[],
  groupSizes: Map<string, number>,
): Map<string, "A" | "B" | "C"> {
  const hostility = new Map<string, Map<string, number>>();
  const friendly = new Map<string, Map<string, number>>();

  function addEdge(
    graph: Map<string, Map<string, number>>,
    u: string,
    v: string,
    w: number,
  ) {
    if (!u || !v || u === v) return;
    let mu = graph.get(u);
    if (!mu) {
      mu = new Map();
      graph.set(u, mu);
    }
    mu.set(v, (mu.get(v) ?? 0) + w);
    let mv = graph.get(v);
    if (!mv) {
      mv = new Map();
      graph.set(v, mv);
    }
    mv.set(u, (mv.get(u) ?? 0) + w);
  }

  for (const ev of distinct) {
    const kg = groupTag(ev.Killer.GuildName || "무소속", ev.Killer.AllianceName || "");
    const vg = groupTag(ev.Victim.GuildName || "무소속", ev.Victim.AllianceName || "");
    addEdge(hostility, kg, vg, 2);

    const partGroups = new Set<string>([kg]);
    for (const p of ev.Participants ?? []) {
      const pg = groupTag(p.GuildName || "무소속", p.AllianceName || "");
      addEdge(hostility, pg, vg, 1);
      partGroups.add(pg);
    }
    const pgList = [...partGroups];
    for (let i = 0; i < pgList.length; i++) {
      for (let j = i + 1; j < pgList.length; j++) {
        addEdge(friendly, pgList[i], pgList[j], 1);
      }
    }
  }

  const orderedGroups = [...groupSizes.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([g]) => g);

  const sideOf = new Map<string, "A" | "B" | "C">();
  if (orderedGroups.length === 0) return sideOf;

  // Largest group anchors Side A
  sideOf.set(orderedGroups[0], "A");

  // Most hostile opponent of Side A anchors Side B
  const hostA = hostility.get(orderedGroups[0]);
  let seedB: string | null = null;
  let bestHost = -1;
  for (const g of orderedGroups.slice(1)) {
    const h = hostA?.get(g) ?? 0;
    if (h > bestHost) {
      bestHost = h;
      seedB = g;
    }
  }
  if (seedB) sideOf.set(seedB, "B");

  // Assign remaining groups greedily by (hostility to opposite + friendly to same)
  for (const g of orderedGroups) {
    if (sideOf.has(g)) continue;
    let scoreA = 0;
    let scoreB = 0;
    for (const [other, h] of hostility.get(g) ?? []) {
      const s = sideOf.get(other);
      if (s === "A") scoreB += h;
      else if (s === "B") scoreA += h;
    }
    for (const [other, f] of friendly.get(g) ?? []) {
      const s = sideOf.get(other);
      if (s === "A") scoreA += f;
      else if (s === "B") scoreB += f;
    }
    if (scoreA === 0 && scoreB === 0) {
      sideOf.set(g, "C");
    } else if (scoreA >= scoreB) {
      sideOf.set(g, "A");
    } else {
      sideOf.set(g, "B");
    }
  }

  return sideOf;
}

export function buildBattleAnalytics(
  events: KillEvent[],
  roster?: Roster,
): BattleAnalyticsResult {
  const distinct = uniqueEvents(events).sort(
    (a, b) => Date.parse(a.TimeStamp) - Date.parse(b.TimeStamp),
  );

  interface PlayerAcc {
    id: string;
    name: string;
    guild: string;
    alliance: string;
    weaponRaw: string | null;
    gear: PlayerGear6;
    ipSum: number;
    ipCount: number;
    damage: number;
    heal: number;
    kills: number;
    deaths: number;
    assists: number;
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
        gear: {
          mainHand: null,
          offHand: null,
          head: null,
          armor: null,
          shoes: null,
          cape: null,
        },
        ipSum: 0,
        ipCount: 0,
        damage: 0,
        heal: 0,
        kills: 0,
        deaths: 0,
        assists: 0,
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

  if (roster) {
    for (const r of roster) {
      const acc = getOrCreate(r.id, r.name, r.guildName, r.allianceName);
      acc.kills = r.kills;
      acc.deaths = r.deaths;
    }
  }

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
    mergeGear(killer.gear, ev.Killer.Equipment);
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
    mergeGear(victim.gear, ev.Victim.Equipment);
    if (ev.Victim.AverageItemPower && ev.Victim.AverageItemPower > 300) {
      victim.ipSum += ev.Victim.AverageItemPower;
      victim.ipCount++;
    }

    const assistedInEvent = new Set<string>();
    for (const part of ev.Participants ?? []) {
      const acc = getOrCreate(
        part.Id,
        part.Name,
        part.GuildName,
        part.AllianceName,
      );
      if (part.Id !== ev.Killer.Id && !assistedInEvent.has(part.Id)) {
        acc.assists++;
        assistedInEvent.add(part.Id);
      }
      if (part.DamageDone && part.DamageDone > 0) {
        acc.damage += part.DamageDone;
      }
      if (part.SupportHealingDone && part.SupportHealingDone > 0) {
        acc.heal += part.SupportHealingDone;
      }
      if (!acc.weaponRaw && part.Equipment?.MainHand?.Type) {
        acc.weaponRaw = part.Equipment.MainHand.Type;
      }
      mergeGear(acc.gear, part.Equipment);
      if (part.AverageItemPower && part.AverageItemPower > 300) {
        acc.ipSum += part.AverageItemPower;
        acc.ipCount++;
      }
    }
  }

  // Compute group sizes & assign Side A / B / C
  const groupSizes = new Map<string, number>();
  for (const p of map.values()) {
    const gt = groupTag(p.guild, p.alliance);
    groupSizes.set(gt, (groupSizes.get(gt) ?? 0) + 1);
  }
  const sideOfGroup = assignSides(distinct, groupSizes);
  const getSide = (guild: string, alliance: string): "A" | "B" | "C" =>
    sideOfGroup.get(groupTag(guild, alliance)) ?? "C";

  const players: BattlePlayerRow[] = [...map.values()]
    .map((p) => {
      const wCode = stripWeapon(p.weaponRaw);
      const kd =
        p.deaths > 0
          ? Math.round((p.kills / p.deaths) * 100) / 100
          : p.kills;
      return {
        id: p.id,
        name: p.name,
        guild: p.guild,
        alliance: p.alliance,
        side: getSide(p.guild, p.alliance),
        weaponCode: wCode,
        weaponIcon: p.gear.mainHand?.icon ?? null,
        weaponName: wCode ? weaponLabel(wCode) : "장비 미확인",
        gear: p.gear,
        role: classifyBattleRole(wCode),
        ip: p.ipCount > 0 ? Math.round(p.ipSum / p.ipCount) : null,
        damage: Math.round(p.damage),
        heal: Math.round(p.heal),
        kills: p.kills,
        deaths: p.deaths,
        assists: p.assists,
        kd,
        killFame: Math.round(p.killFame),
        deathFame: Math.round(p.deathFame),
      };
    })
    .sort((a, b) => b.kills - a.kills || b.damage - a.damage);

  // Aggregate Guilds, Alliances & Sides
  interface GroupAcc {
    name: string;
    alliance: string;
    side: "A" | "B" | "C";
    players: number;
    kills: number;
    deaths: number;
    ipSum: number;
    ipCount: number;
    fame: number;
  }

  const guildMap = new Map<string, GroupAcc>();
  const allianceMap = new Map<string, GroupAcc>();
  const sideAccMap: Record<
    "A" | "B" | "C",
    {
      players: number;
      kills: number;
      deaths: number;
      ipSum: number;
      ipCount: number;
      fame: number;
      groups: Map<string, number>;
    }
  > = {
    A: { players: 0, kills: 0, deaths: 0, ipSum: 0, ipCount: 0, fame: 0, groups: new Map() },
    B: { players: 0, kills: 0, deaths: 0, ipSum: 0, ipCount: 0, fame: 0, groups: new Map() },
    C: { players: 0, kills: 0, deaths: 0, ipSum: 0, ipCount: 0, fame: 0, groups: new Map() },
  };

  for (const p of players) {
    const gKey = p.guild || "무소속";
    const g = guildMap.get(gKey) ?? {
      name: gKey,
      alliance: p.alliance,
      side: p.side,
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
      alliance: "",
      side: p.side,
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

    const sa = sideAccMap[p.side];
    sa.players++;
    sa.kills += p.kills;
    sa.deaths += p.deaths;
    sa.fame += p.killFame;
    if (p.ip) {
      sa.ipSum += p.ip;
      sa.ipCount++;
    }
    const gt = groupTag(p.guild, p.alliance);
    sa.groups.set(gt, (sa.groups.get(gt) ?? 0) + 1);
  }

  const toGroupRow = (g: GroupAcc): BattleGroupRow => ({
    name: g.name,
    alliance: g.alliance || undefined,
    side: g.side,
    players: g.players,
    kills: g.kills,
    deaths: g.deaths,
    kd: g.deaths > 0 ? Math.round((g.kills / g.deaths) * 100) / 100 : g.kills,
    avgIp: g.ipCount > 0 ? Math.round(g.ipSum / g.ipCount) : null,
    fame: g.fame,
  });

  const guilds = [...guildMap.values()]
    .map(toGroupRow)
    .sort((a, b) => b.players - a.players || b.kills - a.kills);
  const alliances = [...allianceMap.values()]
    .map(toGroupRow)
    .sort((a, b) => b.players - a.players || b.kills - a.kills);

  const sides: BattleSideSummary[] = (["A", "B", "C"] as const)
    .filter((s) => sideAccMap[s].players > 0)
    .map((s) => {
      const sa = sideAccMap[s];
      const topGroups = [...sa.groups.entries()]
        .sort((x, y) => y[1] - x[1])
        .slice(0, 4)
        .map(([name]) => name);
      return {
        side: s,
        label: s === "A" ? "진영 A" : s === "B" ? "진영 B" : "제3세력",
        topGroups,
        players: sa.players,
        kills: sa.kills,
        deaths: sa.deaths,
        avgIp: sa.ipCount > 0 ? Math.round(sa.ipSum / sa.ipCount) : null,
        fame: sa.fame,
      };
    });

  // Minute-by-minute Kill Timeline
  let durationMinutes = 0;
  const timeline: BattleTimelineBucket[] = [];
  if (distinct.length > 0) {
    const startMs = Date.parse(distinct[0].TimeStamp);
    const endMs = Date.parse(distinct[distinct.length - 1].TimeStamp);
    durationMinutes = Math.max(1, Math.ceil((endMs - startMs) / 60_000));
    const bucketCount = Math.min(60, Math.max(1, durationMinutes + 1));
    const stepMs = Math.max(60_000, Math.ceil((endMs - startMs + 1) / bucketCount));

    const buckets = Array.from({ length: bucketCount }, (_, i) => ({
      minute: Math.round((i * stepMs) / 60_000),
      label: `+${Math.round((i * stepMs) / 60_000)}분`,
      sideAKills: 0,
      sideBKills: 0,
      otherKills: 0,
      cumA: 0,
      cumB: 0,
    }));

    for (const ev of distinct) {
      const idx = Math.min(
        bucketCount - 1,
        Math.max(0, Math.floor((Date.parse(ev.TimeStamp) - startMs) / stepMs)),
      );
      const ks = getSide(
        ev.Killer.GuildName || "무소속",
        ev.Killer.AllianceName || "",
      );
      if (ks === "A") buckets[idx].sideAKills++;
      else if (ks === "B") buckets[idx].sideBKills++;
      else buckets[idx].otherKills++;
    }

    let cA = 0;
    let cB = 0;
    for (const b of buckets) {
      cA += b.sideAKills;
      cB += b.sideBKills;
      b.cumA = cA;
      b.cumB = cB;
      timeline.push(b);
    }
  }

  // Detailed Kill Feed (top 120 most recent/impactful kills)
  const killFeed: DetailedKillItem[] = [...distinct]
    .sort((a, b) => (b.TotalVictimKillFame ?? 0) - (a.TotalVictimKillFame ?? 0))
    .slice(0, 120)
    .map((ev) => ({
      eventId: ev.EventId,
      timestamp: ev.TimeStamp,
      killFame: Math.round(ev.TotalVictimKillFame ?? 0),
      killer: {
        name: ev.Killer.Name,
        guild: ev.Killer.GuildName || "무소속",
        alliance: ev.Killer.AllianceName || "",
        ip: ev.Killer.AverageItemPower
          ? Math.round(ev.Killer.AverageItemPower)
          : null,
        side: getSide(
          ev.Killer.GuildName || "무소속",
          ev.Killer.AllianceName || "",
        ),
        gear: extractGear6(ev.Killer.Equipment),
      },
      victim: {
        name: ev.Victim.Name,
        guild: ev.Victim.GuildName || "무소속",
        alliance: ev.Victim.AllianceName || "",
        ip: ev.Victim.AverageItemPower
          ? Math.round(ev.Victim.AverageItemPower)
          : null,
        side: getSide(
          ev.Victim.GuildName || "무소속",
          ev.Victim.AllianceName || "",
        ),
        gear: extractGear6(ev.Victim.Equipment),
      },
      assistCount: Math.max(0, (ev.Participants?.length ?? 1) - 1),
      assists: (ev.Participants ?? [])
        .filter((p) => p.Id !== ev.Killer.Id)
        .sort((a, b) => (b.DamageDone ?? 0) - (a.DamageDone ?? 0))
        .slice(0, 10)
        .map((p) => ({
          name: p.Name,
          guild: p.GuildName || "무소속",
          damage: Math.round(p.DamageDone ?? 0),
          heal: Math.round(p.SupportHealingDone ?? 0),
          weaponIcon: parseSlot(p.Equipment?.MainHand?.Type)?.icon ?? null,
        })),
    }));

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
    durationMinutes,
    totalEventsParsed: distinct.length,
    sides,
    timeline,
    alliances,
    guilds,
    players,
    killFeed,
    replay: buildReplayEvents(distinct, players),
    mvps: {
      topKills: pickTop((p) => p.kills),
      topHeal: pickTop((p) => p.heal),
      topDamage: pickTop((p) => p.damage),
      topDeathFame: pickTop((p) => p.deathFame),
    },
  };
}
