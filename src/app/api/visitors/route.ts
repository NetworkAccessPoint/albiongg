import { NextResponse } from "next/server";
import { z } from "zod";
import { getDbCache, setDbCache } from "@/lib/db-cache";

export const dynamic = "force-dynamic";

const ONLINE_WINDOW_MS = 2 * 60 * 1000; // 2 minutes active window
const DAY_CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

// In-memory active sessions for real-time online count
const activeSessions = new Map<string, number>();

// In-memory mirror of today's unique visitors (hydrated from PostgreSQL ApiCache)
let currentKstDay = "";
let todayVisitors = new Set<string>();
let hydratedDay = "";

function getKstDateKey(): string {
  // Format YYYY-MM-DD in Asia/Seoul (UTC+9)
  const kst = new Date(Date.now() + 9 * 60 * 60 * 1000);
  return kst.toISOString().slice(0, 10);
}

function pruneOnline(now: number): number {
  for (const [sid, lastSeen] of activeSessions) {
    if (now - lastSeen > ONLINE_WINDOW_MS) {
      activeSessions.delete(sid);
    }
  }
  return activeSessions.size;
}

async function ensureDayHydrated(day: string): Promise<void> {
  if (currentKstDay !== day) {
    currentKstDay = day;
    todayVisitors = new Set<string>();
    hydratedDay = "";
  }
  if (hydratedDay === day) return;

  const cacheKey = `visitors:day:${day}`;
  const cached = await getDbCache<{ visitors: string[] }>(cacheKey);
  if (cached?.payload?.visitors && Array.isArray(cached.payload.visitors)) {
    for (const v of cached.payload.visitors) {
      todayVisitors.add(v);
    }
  }
  hydratedDay = day;
}

const postSchema = z.object({
  sessionId: z.string().regex(/^[a-zA-Z0-9_-]{8,64}$/),
  visitorId: z.string().regex(/^[a-zA-Z0-9_-]{8,64}$/),
});

export async function GET() {
  const day = getKstDateKey();
  await ensureDayHydrated(day);
  const online = pruneOnline(Date.now());
  return NextResponse.json({
    ok: true,
    data: {
      online,
      today: todayVisitors.size,
      date: day,
    },
  });
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }

  const parsed = postSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ ok: false }, { status: 400 });
  }

  const now = Date.now();
  const day = getKstDateKey();
  await ensureDayHydrated(day);

  activeSessions.set(parsed.data.sessionId, now);
  const online = pruneOnline(now);

  const isNewToday = !todayVisitors.has(parsed.data.visitorId);
  if (isNewToday) {
    todayVisitors.add(parsed.data.visitorId);
    // Persist updated daily unique set to PostgreSQL ApiCache (cap at 50k entries for safety)
    const list = [...todayVisitors].slice(-50000);
    await setDbCache(
      `visitors:day:${day}`,
      "visitors",
      { visitors: list },
      DAY_CACHE_TTL_MS,
    );
  }

  return NextResponse.json({
    ok: true,
    data: {
      online: Math.max(1, online),
      today: Math.max(1, todayVisitors.size),
      date: day,
    },
  });
}
