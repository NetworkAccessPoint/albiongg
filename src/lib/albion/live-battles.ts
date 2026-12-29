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

export function normalizeBattles(
  region: AlbionRegion,
  raw: unknown,
): LiveBattleItem[] {
  if (!Array.isArray(raw)) return [];
  const items: LiveBattleItem[] = [];
  for (const row of raw) {
    const ok = rawBattleSchema.safeParse(row);
    if (!ok.success) continue;
    const b = ok.data;
    const guilds = Object.values(b.guilds ?? {})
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
    });
  }
  return items;
}

export async function getRecentTopBattles(
  region: AlbionRegion = "asia",
  limit = 10,
  options?: {
    range?: "day" | "week";
    sort?: "totalfame" | "recent";
    minPlayers?: number;
  },
): Promise<LiveBattleItem[]> {
  const range = options?.range ?? "day";
  const sort = options?.sort ?? "totalfame";
  const minPlayers = options?.minPlayers ?? 0;
  const windowMs = (range === "week" ? 7 : 1) * 86400000;
  const now = Date.now();
  const rows = await prisma.battleSummary.findMany({
    where: {
      region,
      startTime: { gte: new Date(now - windowMs), lte: new Date(now) },
      playerCount: { gte: minPlayers },
    },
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

export async function searchGuildRecentBattles(
  region: AlbionRegion,
  guildQuery: string,
): Promise<{
  guild: { id: string; name: string } | null;
  battles: LiveBattleItem[];
}> {
  const q = guildQuery.trim();
  if (!q) return { guild: null, battles: [] };

  const searchUrl = `https://${HOSTS[region]}.albiononline.com/api/gameinfo/search?q=${encodeURIComponent(q)}`;
  const searchRes = await fetch(searchUrl, {
    signal: AbortSignal.timeout(8000),
    redirect: "error",
    cache: "no-store",
  });
  if (!searchRes.ok) return { guild: null, battles: [] };

  const searchJson = (await searchRes.json()) as {
    guilds?: Array<{ Id?: string; Name?: string }>;
  };
  const guilds = (searchJson.guilds ?? []).filter(
    (g): g is { Id: string; Name: string } =>
      typeof g.Id === "string" && typeof g.Name === "string",
  );
  const matched =
    guilds.find((g) => g.Name.toLowerCase() === q.toLowerCase()) ?? guilds[0];
  if (!matched) return { guild: null, battles: [] };

  const battlesUrl = `https://${HOSTS[region]}.albiononline.com/api/gameinfo/battles?guildId=${encodeURIComponent(matched.Id)}&limit=10&sort=recent`;
  const battlesRes = await fetch(battlesUrl, {
    signal: AbortSignal.timeout(8000),
    redirect: "error",
    cache: "no-store",
  });
  if (!battlesRes.ok) {
    return { guild: { id: matched.Id, name: matched.Name }, battles: [] };
  }

  return {
    guild: { id: matched.Id, name: matched.Name },
    battles: normalizeBattles(region, await battlesRes.json()),
  };
}
