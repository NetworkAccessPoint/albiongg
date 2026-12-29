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
  BattlePage & { fetchedAt: number }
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
  const windowMs = (range === "week" ? 7 : 1) * 86400000;
  const found = new Map<number, LiveBattleItem>();
  const signal = AbortSignal.timeout(8000);
  const inRange = (b: LiveBattleItem, now: number) => {
    const start = Date.parse(b.startTime);
    return start >= now - windowMs && start <= now && b.playerCount >= minPlayers;
  };

  // The upstream day ranking can include older battles. Backfill from recent pages.
  let offset = 0;
  for (let page = 0; page < 8 && found.size < limit; page++) {
    const ranking = page === 0 && sort === "totalfame";
    const order = ranking ? "totalfame" : "recent";
    let batch;
    try {
      batch = await loadBattlePage(region, range, order, offset, signal);
    } catch (error) {
      if (!found.size) throw error;
      break;
    }
    const now = Date.now();
    for (const battle of batch.items) {
      if (inRange(battle, now)) found.set(battle.id, battle);
    }
    if (!ranking) {
      if (!batch.full) break;
      offset += 50;
    }
  }

  const now = Date.now();
  return [...found.values()]
    .filter(b => inRange(b, now))
    .sort((a, b) =>
      (sort === "totalfame" ? b.totalFame - a.totalFame : 0) ||
      Date.parse(b.startTime) - Date.parse(a.startTime) || b.id - a.id)
    .slice(0, limit);
}

type BattlePage = { items: LiveBattleItem[]; full: boolean };

async function loadBattlePage(
  region: AlbionRegion, range: string, sort: string, offset: number, signal: AbortSignal,
): Promise<BattlePage> {
  const key = `battle_page:${region}:${range}:${sort}:${offset}`;
  const cached = battleCache.get(key);
  if (cached && Date.now() - cached.fetchedAt < CACHE_TTL_MS) return cached;
  const hit = await getDbCache<BattlePage>(key);
  if (hit) {
    battleCache.set(key, { ...hit.payload, fetchedAt: hit.updatedAt.getTime() });
    return hit.payload;
  }
  try {
    const url = `https://${HOSTS[region]}.albiononline.com/api/gameinfo/battles?range=${range}&limit=50&sort=${sort}&offset=${offset}`;
    const res = await fetch(url, { signal, redirect: "error", cache: "no-store" });
    if (!res.ok) throw new Error(`Battle lookup failed (${res.status})`);
    const raw: unknown = await res.json();
    if (!Array.isArray(raw)) throw new Error("Invalid battle list");
    const batch = { items: normalizeBattles(region, raw), full: raw.length === 50 };
    battleCache.set(key, { ...batch, fetchedAt: Date.now() });
    await setDbCache(key, "top_battles", batch, CACHE_TTL_MS);
    return batch;
  } catch (error) {
    if (cached) return cached;
    throw error;
  }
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
