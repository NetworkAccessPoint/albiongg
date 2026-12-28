import { z } from "zod";
import { getDbCache, setDbCache } from "@/lib/db-cache";
import type { AlbionRegion } from "./types";

const HOSTS: Record<AlbionRegion, string> = {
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

const battleCache = new Map<
  string,
  { fetchedAt: number; items: LiveBattleItem[] }
>();
const CACHE_TTL_MS = 3 * 60 * 1000;

function normalizeBattles(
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
  const fetchLimit = minPlayers > 0 ? Math.max(limit, 30) : limit;
  const key = `top_battles:${region}:${range}:${sort}:${fetchLimit}`;
  const cached = battleCache.get(key);
  let items: LiveBattleItem[] | null = null;

  if (cached && Date.now() - cached.fetchedAt < CACHE_TTL_MS) {
    items = cached.items;
  } else {
    const dbHit = await getDbCache<LiveBattleItem[]>(key);
    if (dbHit && Array.isArray(dbHit.payload) && dbHit.payload.length > 0) {
      battleCache.set(key, { fetchedAt: Date.now(), items: dbHit.payload });
      items = dbHit.payload;
    }
  }

  if (!items) {
    const url = `https://${HOSTS[region]}.albiononline.com/api/gameinfo/battles?range=${range}&limit=${fetchLimit}&sort=${sort}`;
    const res = await fetch(url, {
      signal: AbortSignal.timeout(8000),
      redirect: "error",
      cache: "no-store",
    });
    if (!res.ok) return cached?.items ?? [];
    items = normalizeBattles(region, await res.json());
    battleCache.set(key, { fetchedAt: Date.now(), items });
    if (items.length > 0) {
      await setDbCache(key, "top_battles", items, 10 * 60 * 1000);
    }
  }

  return items
    .filter((b) => b.playerCount >= minPlayers)
    .slice(0, limit);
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
