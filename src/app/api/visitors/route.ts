import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { kstDay, visitorKey } from "@/lib/visitors";

export const dynamic = "force-dynamic";
const cookieName = "__Host-albiongg_visit";

async function counts(now: number, date: string) {
  const category = "visitors:v2:" + date;
  const [data] = await prisma.$queryRaw<{ online: number; today: number }[]>`
    SELECT count(*) FILTER (WHERE "updatedAt" > ${new Date(now - 120_000)})::int AS online,
           count(*)::int AS today
    FROM "ApiCache" WHERE category = ${category}`;
  return NextResponse.json({ ok: true, data: { ...data, date } }, {
    headers: { "Cache-Control": "private, no-store" },
  });
}

export async function GET() {
  const now = Date.now();
  return counts(now, kstDay(now));
}

let cleanedDay = "";

export async function POST(request: NextRequest) {
  const now = Date.now();
  const day = kstDay(now);
  const cookie = request.cookies.get(cookieName)?.value ?? "";
  const token = visitorKey(request.headers, cookie, day, process.env.VISITOR_HASH_SECRET ?? "");
  if (!token) return new NextResponse(null, { status: 204 });

  const category = "visitors:v2:" + day;
  const key = category + ":" + token.split(".")[0];
  const midnight = new Date(Date.parse(day + "T00:00:00+09:00") + 86400_000);
  await prisma.apiCache.upsert({
    where: { key },
    create: { key, category, payload: {}, expiresAt: midnight },
    update: { updatedAt: new Date(now) },
  });
  if (cleanedDay !== day) {
    await prisma.apiCache.deleteMany({
      where: { category: { startsWith: "visitors:v2:" }, expiresAt: { lte: new Date(now) } },
    });
    cleanedDay = day;
  }
  const response = await counts(now, day);
  if (cookie !== token) {
    response.cookies.set(cookieName, token, {
      httpOnly: true, secure: true, sameSite: "strict", path: "/", expires: midnight,
    });
  }
  return response;
}
