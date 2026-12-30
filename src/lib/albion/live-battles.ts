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
  const [eligible, rows, contacts] = await Promise.all([
    prisma.battleSummary.count({ where: { ...where, guildKeys: undefined } }),
    prisma.battleSummary.findMany({ where, select: { guildKeys: true, topGuilds: true } }),
    prisma.$queryRaw<{ name: string; fights: number }[]>`
      WITH reports AS MATERIALIZED (
        SELECT b."battleId", c.payload->'events' AS events, c.payload->'summary'->'players' AS players
        FROM "BattleSummary" b JOIN "ApiCache" c
          ON c.key = 'battle:' || b.region || ':' || b."battleId"::text || ':v3'
        WHERE b.region = ${region} AND b."guildKeys" @> ARRAY[${key}]::text[]
          AND b."startTime" BETWEEN ${where.startTime.gte} AND ${where.startTime.lte}
          AND b."collectedAt" <= ${where.collectedAt.lte} AND b."playerCount" >= ${where.playerCount.gte}
          AND c."expiresAt" > now()
      ), sides AS MATERIALIZED (
        SELECT r."battleId",
          coalesce(r.players->(e#>>'{Killer,Id}')->>'guildName', e#>>'{Killer,GuildName}') k,
          coalesce(r.players->(e#>>'{Victim,Id}')->>'guildName', e#>>'{Victim,GuildName}') v
        FROM reports r CROSS JOIN LATERAL jsonb_array_elements(r.events) e
      ), duels AS (
        SELECT "battleId", CASE WHEN lower(k) = ${key} THEN v ELSE k END AS other
        FROM sides WHERE lower(k) = ${key} OR lower(v) = ${key}
      )
      SELECT min(other) AS name, count(DISTINCT "battleId")::int AS fights FROM duels
      WHERE other <> '' AND lower(other) <> ${key}
      GROUP BY lower(other) ORDER BY fights DESC, name LIMIT 5`,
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
  return { eligible, total: rows.length, covered, kills, deaths, frequent, opponents: contacts };
}
