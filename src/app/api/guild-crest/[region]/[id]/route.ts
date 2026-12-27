import { z } from "zod";
import { guildLogo } from "@/lib/albion/gameinfo";

const params = z.object({
  region: z.enum(["asia", "europe", "americas"]),
  id: z.string().regex(/^[a-zA-Z0-9_-]{22}$/),
});

const POSITIVE_TTL_MS = 10 * 60_000;
const NEGATIVE_TTL_MS = 2 * 60_000;
const MAX_CACHE_ENTRIES = 500;

const crestCache = new Map<string, { logo: string | null; expiresAt: number }>();

function readCachedCrest(cacheKey: string): string | null | undefined {
  const entry = crestCache.get(cacheKey);
  if (!entry) return undefined;
  if (Date.now() > entry.expiresAt) {
    crestCache.delete(cacheKey);
    return undefined;
  }
  return entry.logo;
}

function writeCachedCrest(cacheKey: string, logo: string | null): void {
  if (crestCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = crestCache.keys().next().value;
    if (oldestKey !== undefined) crestCache.delete(oldestKey);
  }
  crestCache.set(cacheKey, {
    logo,
    expiresAt: Date.now() + (logo ? POSITIVE_TTL_MS : NEGATIVE_TTL_MS),
  });
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ region: string; id: string }> },
) {
  const query = params.safeParse(await context.params);
  if (!query.success) return new Response(null, { status: 400 });
  const { region, id } = query.data;
  const cacheKey = `${region}:${id}`;

  let logo = readCachedCrest(cacheKey);
  if (logo === undefined) {
    logo = await guildLogo(region, id).catch(() => null);
    writeCachedCrest(cacheKey, logo);
  }

  const headers = new Headers({
    "Cache-Control": logo
      ? "public, max-age=600, stale-while-revalidate=300"
      : "public, max-age=120",
  });
  if (logo) headers.set("Location", logo);
  return new Response(null, { status: logo ? 302 : 204, headers });
}
