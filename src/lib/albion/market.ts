import { z } from "zod";
import type { AlbionRegion } from "./types";

export const AODP_HOSTS: Record<AlbionRegion, string> = {
  asia: "east.albion-online-data.com",
  europe: "europe.albion-online-data.com",
  americas: "west.albion-online-data.com",
};

export const MARKET_CITIES = [
  "Caerleon",
  "Bridgewatch",
  "Fort Sterling",
  "Lymhurst",
  "Martlock",
  "Thetford",
  "Brecilien",
  "Black Market",
] as const;

export const CITY_LABELS_KO: Record<string, string> = {
  Caerleon: "칼레온",
  Bridgewatch: "브리지워치",
  "Fort Sterling": "포트 스털링",
  Lymhurst: "림허스트",
  Martlock: "마트록",
  Thetford: "테트포드",
  Brecilien: "브레실리엔",
  "Black Market": "암시장",
};

const priceRowSchema = z.object({
  item_id: z.string(),
  city: z.string(),
  quality: z.number(),
  sell_price_min: z.number(),
  sell_price_min_date: z.string(),
  sell_price_max: z.number(),
  buy_price_max: z.number(),
  buy_price_max_date: z.string(),
});

export type RawPriceRow = z.infer<typeof priceRowSchema>;

export interface CityPriceQuote {
  city: string;
  cityKo: string;
  quality: number;
  sellPriceMin: number;
  sellDate: string | null;
  buyPriceMax: number;
  buyDate: string | null;
  sellStale: boolean;
  buyStale: boolean;
}

export interface ItemMarketSnapshot {
  itemId: string;
  region: AlbionRegion;
  lowestSell: { city: string; cityKo: string; price: number } | null;
  highestBuy: { city: string; cityKo: string; price: number } | null;
  arbitrageProfit: number | null;
  cities: CityPriceQuote[];
}

export interface GoldPricePoint {
  price: number;
  timestamp: string;
}

const PRICE_CACHE_TTL_MS = 10 * 60 * 1000;
const GOLD_CACHE_TTL_MS = 15 * 60 * 1000;

const priceCache = new Map<string, { fetchedAt: number; rows: RawPriceRow[] }>();
const goldCache = new Map<
  AlbionRegion,
  { fetchedAt: number; points: GoldPricePoint[] }
>();

export function cleanDate(d: string): string | null {
  if (!d || d.startsWith("0001-01-01")) return null;
  const ms = Date.parse(/(Z|[+-]\d{2}:?\d{2})$/i.test(d) ? d : d + "Z");
  return Number.isFinite(ms) ? new Date(ms).toISOString() : null;
}

export async function fetchAodpPrices(
  region: AlbionRegion,
  itemIds: string[],
  qualities: number[] = [1, 2],
): Promise<RawPriceRow[]> {
  const uniqueIds = [...new Set(itemIds.filter((s) => /^[A-Z0-9_@]+$/i.test(s)))];
  if (uniqueIds.length === 0) return [];

  const cacheKey = `${region}:${qualities.join(",")}:${uniqueIds.sort().join(",")}`;
  const cached = priceCache.get(cacheKey);
  if (cached && Date.now() - cached.fetchedAt < PRICE_CACHE_TTL_MS) {
    return cached.rows;
  }

  // Batch up to 50 item IDs per request to respect URL length & AODP limits
  const allRows: RawPriceRow[] = [];
  for (let i = 0; i < uniqueIds.length; i += 50) {
    const chunk = uniqueIds.slice(i, i + 50);
    const locations = MARKET_CITIES.join(",");
    const url = `https://${AODP_HOSTS[region]}/api/v2/stats/prices/${encodeURIComponent(chunk.join(","))}.json?locations=${encodeURIComponent(locations)}&qualities=${qualities.join(",")}`;
    const res = await fetch(url, {
      headers: {
        "Accept-Encoding": "gzip, deflate",
        Accept: "application/json",
      },
      signal: AbortSignal.timeout(8000),
      cache: "no-store",
    });
    if (!res.ok) continue;
    const raw = (await res.json()) as unknown;
    if (!Array.isArray(raw)) continue;
    for (const row of raw) {
      const parsed = priceRowSchema.safeParse(row);
      if (parsed.success) allRows.push(parsed.data);
    }
  }

  if(priceCache.size>=300) priceCache.delete(priceCache.keys().next().value??"");
  priceCache.set(cacheKey, { fetchedAt: Date.now(), rows: allRows });
  return allRows;
}

export async function getItemMarketSnapshot(
  region: AlbionRegion,
  itemId: string,
  quality = 2,
): Promise<ItemMarketSnapshot> {
  const rows = await fetchAodpPrices(region, [itemId], quality===1?[1]:[quality, 1]);

  // Prefer requested quality, fall back to quality 1 if 0
  const byCity = new Map<string, CityPriceQuote>();
  for (const city of MARKET_CITIES) {
    const preferred = rows.find((r) => r.city === city && r.quality === quality);
    const fallback = rows.find((r) => r.city === city && r.quality === 1);
    const chosen =
      preferred && (preferred.sell_price_min > 0 || preferred.buy_price_max > 0)
        ? preferred
        : fallback ?? preferred;
    const sellDate = chosen ? cleanDate(chosen.sell_price_min_date) : null;
    const buyDate = chosen ? cleanDate(chosen.buy_price_max_date) : null;
    const cutoff = Date.now() - 24 * 3600000;
    byCity.set(city, {
      city,
      cityKo: CITY_LABELS_KO[city] ?? city,
      quality: chosen?.quality ?? quality,
      sellPriceMin: chosen?.sell_price_min ?? 0,
      sellDate, sellStale: !sellDate || Date.parse(sellDate) > Date.now()+60000 || Date.parse(sellDate) < cutoff,
      buyPriceMax: chosen?.buy_price_max ?? 0,
      buyDate, buyStale: !buyDate || Date.parse(buyDate) > Date.now()+60000 || Date.parse(buyDate) < cutoff,
    });
  }

  const cities = [...byCity.values()];

  let lowestSell: ItemMarketSnapshot["lowestSell"] = null;
  let highestBuy: ItemMarketSnapshot["highestBuy"] = null;

  for (const c of cities) {
    if (c.city !== "Black Market" && !c.sellStale && c.sellPriceMin > 0) {
      if (!lowestSell || c.sellPriceMin < lowestSell.price) {
        lowestSell = { city: c.city, cityKo: c.cityKo, price: c.sellPriceMin };
      }
    }
    if (!c.buyStale && c.buyPriceMax > 0) {
      if (!highestBuy || c.buyPriceMax > highestBuy.price) {
        highestBuy = { city: c.city, cityKo: c.cityKo, price: c.buyPriceMax };
      }
    }
  }

  const arbitrageProfit =
    lowestSell && highestBuy && highestBuy.price > lowestSell.price
      ? Math.round(highestBuy.price * 0.935 - lowestSell.price)
      : null;

  return {
    itemId,
    region,
    lowestSell,
    highestBuy,
    arbitrageProfit,
    cities,
  };
}

/**
 * Returns a map of itemId -> lowest royal-city sell price (silver)
 * for quick batch valuation of gear sets / killboard loadouts.
 */
export async function estimateItemPrices(
  region: AlbionRegion,
  itemIds: string[],
): Promise<Map<string, number>> {
  const result = new Map<string, number>();
  const rows = await fetchAodpPrices(region, itemIds, [2, 1]).catch(() => []);
  for (const r of rows) {
    if (r.city === "Black Market" || r.sell_price_min <= 0) continue;
    const observed = cleanDate(r.sell_price_min_date);
    if (!observed || Date.now() - Date.parse(observed) > 86400000) continue;
    const prev = result.get(r.item_id);
    if (!prev || r.sell_price_min < prev) {
      result.set(r.item_id, r.sell_price_min);
    }
  }
  return result;
}

export async function getGoldHistory(
  region: AlbionRegion,
  count = 48,
): Promise<GoldPricePoint[]> {
  const cached = goldCache.get(region);
  if (cached && Date.now() - cached.fetchedAt < GOLD_CACHE_TTL_MS) {
    return cached.points.slice(-count);
  }

  const url = `https://${AODP_HOSTS[region]}/api/v2/stats/gold.json?count=168`;
  const res = await fetch(url, {
    headers: {
      "Accept-Encoding": "gzip, deflate",
      Accept: "application/json",
    },
    signal: AbortSignal.timeout(8000),
    cache: "no-store",
  });
  if (!res.ok) {
    return [];
  }
  const raw = (await res.json()) as unknown;
  if (!Array.isArray(raw)) return [];
  const points: GoldPricePoint[] = [];
  for (const row of raw) {
    const parsed = z
      .object({ price: z.number(), timestamp: z.string() })
      .safeParse(row);
    if (parsed.success && parsed.data.price > 0) {
      const timestamp = cleanDate(parsed.data.timestamp);
      if (timestamp && Date.parse(timestamp) <= Date.now() + 60000)
        points.push({ price: parsed.data.price, timestamp });
    }
  }
  points.sort((a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp));
  goldCache.set(region, { fetchedAt: Date.now(), points });
  return points.slice(-count);
}
