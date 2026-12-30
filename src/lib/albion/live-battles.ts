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
      .slice(0, 4)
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
  return { items, page, pages, total, asOf, oldest: coverage._min.startTime,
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
    topGuilds: row.topGuilds as LiveBattleItem["topGuilds"],
  }));
}
