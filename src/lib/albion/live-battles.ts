import { z } from "zod";
import { prisma } from "@/lib/db";
import type { AlbionRegion } from "./types";

export const HOSTS: Record<AlbionRegion, string> = {
  asia: "gameinfo-sgp",
  europe: "gameinfo-ams",
  americas: "gameinfo",
};

const guildInBattleSchema = z.object({
  id: z.string(),
  name: z.string(),
  kills: z.number().default(0),
  deaths: z.number().default(0),
  killFame: z.number().default(0),
  alliance: z.string().nullish(),
});

const rawBattleSchema = z.object({
  id: z.number().int().positive(),
  startTime: z.string(),
  endTime: z.string().nullish(),
  totalFame: z.number().default(0),
  totalKills: z.number().default(0),
  players: z.record(z.unknown()).nullish(),
  guilds: z.record(guildInBattleSchema).nullish(),
});

export interface LiveBattleItem {
  id: number;
  region: AlbionRegion;
  startTime: string;
  totalFame: number;
  totalKills: number;
  playerCount: number;
  topGuilds: Array<{
    id: string;
    name: string;
    alliance: string | null;
    kills: number;
    deaths: number;
  }>;
}

export function guildKey(name: string) {
  return name.trim().toLowerCase();
}

export function normalizeBattles(
  region: AlbionRegion,
  raw: unknown,
): Array<LiveBattleItem & { guildKeys: string[]; guildsComplete: boolean }> {
  if (!Array.isArray(raw)) return [];
  const items = [];
  for (const row of raw) {
    const ok = rawBattleSchema.safeParse(row);
    if (!ok.success) continue;
    const b = ok.data;
    const allGuilds = Object.values(b.guilds ?? {});
    const names = new Set(allGuilds.map(g => guildKey(g.name)));
    for (const player of Object.values(b.players ?? {})) {
      if (player && typeof player === "object" && "guildName" in player &&
          typeof player.guildName === "string") names.add(guildKey(player.guildName));
    }
    names.delete("");
    const guilds = allGuilds
      .sort((a, c) => c.kills + c.deaths - (a.kills + a.deaths))
      .map((g) => ({
        id: g.id,
        name: g.name,
        alliance: g.alliance || null,
        kills: g.kills,
        deaths: g.deaths,
      }));
    items.push({
      id: b.id,
      region,
      startTime: b.startTime,
      totalFame: b.totalFame,
      totalKills: b.totalKills,
      playerCount: Object.keys(b.players ?? {}).length,
      topGuilds: guilds,
      guildKeys: [...names],
      guildsComplete: true,
    });
  }
  return items;
}

type BattleFilters = {
  guild?: string;
  range?: "day" | "week";
  sort?: "totalfame" | "recent";
  minPlayers?: number;
};

export const battlePageSize = 20;

function battleWhere(region: AlbionRegion, filters: BattleFilters, asOf: number) {
  const windowMs = (filters.range === "week" ? 7 : 1) * 86400000;
  return {
    region,
    startTime: { gte: new Date(asOf - windowMs), lte: new Date(asOf) },
    playerCount: { gte: filters.minPlayers ?? 0 },
    ...(filters.guild?.trim() ? { guildKeys: { has: guildKey(filters.guild) } } : {}),
  };
}

export async function getBattlePage(
  region: AlbionRegion, filters: BattleFilters, requested: number, snapshot?: number,
) {
  const now = Date.now();
  // Freeze both late imports and new battles while navigating a result set.
  const asOf = snapshot && snapshot <= now && snapshot > now - 86400000 ? snapshot : now;
  const where = {
    ...battleWhere(region, filters, asOf),
    collectedAt: { lte: new Date(asOf) },
  };
  const [total, coverage, check] = await Promise.all([
    prisma.battleSummary.count({ where }),
    prisma.battleSummary.aggregate({ where: { region }, _min: { startTime: true }, _max: { collectedAt: true } }),
    prisma.apiCache.findUnique({ where: { key: "battle-check:" + region }, select: { updatedAt: true } }),
  ]);
  const pages = Math.max(1, Math.ceil(total / battlePageSize));
  const page = Math.min(pages, Math.max(1, requested));
  const items = await readBattles(where, filters.sort, battlePageSize, (page - 1) * battlePageSize);
  const guildStats = filters.guild?.trim() && total
    ? await guildPeriodStats(region, filters.guild, where) : null;
  return { items, page, pages, total, asOf, guildStats, oldest: coverage._min.startTime,
    checked: check?.updatedAt ?? coverage._max.collectedAt };
}

export function getRecentTopBattles(
  region: AlbionRegion = "asia", limit = 10, options: BattleFilters = {},
) {
  return readBattles(battleWhere(region, options, Date.now()), options.sort, limit, 0);
}

async function readBattles(
  where: ReturnType<typeof battleWhere>, sort: BattleFilters["sort"] = "totalfame",
  limit: number, skip: number,
): Promise<LiveBattleItem[]> {
  const { region } = where;
  const rows = await prisma.battleSummary.findMany({
    where,
    skip,
    select: { battleId: true, startTime: true, totalFame: true, totalKills: true, playerCount: true, topGuilds: true },
    orderBy: [
      ...(sort === "totalfame" ? [{ totalFame: "desc" as const }] : []),
      { startTime: "desc" },
      { battleId: "desc" },
    ],
    take: limit,
  });
  return rows.map(row => ({
    region,
    id: Number(row.battleId),
    startTime: row.startTime.toISOString(),
    playerCount: row.playerCount,
    totalFame: Number(row.totalFame),
    totalKills: row.totalKills,
    topGuilds: (row.topGuilds as LiveBattleItem["topGuilds"]).slice(0, 4),
  }));
}

async function guildPeriodStats(region: AlbionRegion, guild: string,
  where: ReturnType<typeof battleWhere> & { collectedAt: { lte: Date } }) {
  const key = guildKey(guild);
  const [eligible, rows, events] = await Promise.all([
    prisma.battleSummary.count({ where: { ...where, guildKeys: undefined } }),
    prisma.battleSummary.findMany({ where, select: { guildKeys: true, topGuilds: true } }),
    prisma.$queryRaw<DuelEvent[]>`
      WITH reports AS MATERIALIZED (
        SELECT b."battleId", b."startTime",
          greatest(b."totalKills", (c.payload#>>'{summary,totalKills}')::int) AS expected,
          c.payload->'events' AS events, c.payload->'summary'->'players' AS players
        FROM "BattleSummary" b JOIN "ApiCache" c
          ON c.key = 'battle:' || b.region || ':' || b."battleId"::text || ':v3'
        WHERE b.region = ${region} AND b."guildKeys" @> ARRAY[${key}]::text[]
          AND b."startTime" BETWEEN ${where.startTime.gte} AND ${where.startTime.lte}
          AND b."collectedAt" <= ${where.collectedAt.lte} AND b."playerCount" >= ${where.playerCount.gte}
          AND c."expiresAt" > (now() AT TIME ZONE 'UTC')
      )
      SELECT r."battleId"::text AS battle, r.expected, e->>'EventId' AS id,
        trim(coalesce(r.players->(e#>>'{Killer,Id}')->>'guildName', e#>>'{Killer,GuildName}')) AS killer,
        trim(coalesce(r.players->(e#>>'{Victim,Id}')->>'guildName', e#>>'{Victim,GuildName}')) AS victim
      FROM reports r CROSS JOIN LATERAL jsonb_array_elements(r.events) e
      WHERE e->>'EventId' IS NOT NULL
      ORDER BY r."startTime" DESC, r."battleId" DESC`,
  ]);
  const names = new Map<string,string>();
  const counts = new Map<string,number>();
  let kills = 0, deaths = 0, covered = 0;
  for (const row of rows) {
    const guilds = row.topGuilds as LiveBattleItem["topGuilds"];
    for (const g of guilds) names.set(guildKey(g.name), g.name);
    const own = guilds.find(g => guildKey(g.name) === key);
    if (own) { kills += own.kills; deaths += own.deaths; covered++; }
    for (const other of row.guildKeys) {
      if (other !== key) counts.set(other, (counts.get(other) ?? 0) + 1);
    }
  }
  const frequent = [...counts].sort(([a,x],[b,y]) => y-x || a.localeCompare(b))
    .slice(0,5).map(([name,n]) => [names.get(name) ?? name, n] as const);
  return { eligible, total: rows.length, covered, kills, deaths, frequent, ...battleRivals(key, events) };
}

type DuelEvent = {
  battle: string; id: string; expected: number; killer: string | null; victim: string | null;
};

export function battleRivals(key: string, events: DuelEvent[]) {
  const reports = new Map<string, Map<string, DuelEvent>>();
  for (const event of events) {
    const report = reports.get(event.battle) ?? new Map<string, DuelEvent>();
    report.set(event.id, event);
    reports.set(event.battle, report);
  }

  const rivals = new Map<string, {
    name: string; fights: number; kills: number; deaths: number;
    wins: number; losses: number; draws: number; battles: string[];
  }>();
  let complete = 0;
  for (const [battle, report] of reports) {
    const scores = new Map<string, number>();
    const full = report.size === report.values().next().value?.expected;
    for (const { killer, victim } of report.values()) {
      if (!killer || !victim) continue;
      const kill = guildKey(killer) === key;
      const death = guildKey(victim) === key;
      if (kill === death) continue;
      const name = kill ? victim : killer;
      const other = guildKey(name);
      const rival = rivals.get(other) ?? {
        name, fights: 0, kills: 0, deaths: 0, wins: 0, losses: 0, draws: 0, battles: [] as string[],
      };
      if (kill) rival.kills++;
      else rival.deaths++;
      scores.set(other, (scores.get(other) ?? 0) + (kill ? 1 : -1));
      rivals.set(other, rival);
    }
    if (full) complete++;
    for (const [other, score] of scores) {
      const rival = rivals.get(other)!;
      rival.fights++;
      if (rival.battles.length < 5) rival.battles.push(battle);
      if (full) rival[score > 0 ? "wins" : score < 0 ? "losses" : "draws"]++;
    }
  }
  const opponents = [...rivals.values()].sort((a, b) => b.fights - a.fights ||
    b.kills + b.deaths - a.kills - a.deaths || a.name.localeCompare(b.name));
  return { detailed: reports.size, complete, opponents };
}
