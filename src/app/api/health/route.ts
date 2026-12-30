import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const headers = { "Cache-Control": "no-store" };
  try {
    await prisma.$queryRaw`SELECT 1`;
    return Response.json({ app: "ok", database: "ok" }, { headers });
  } catch {
    return Response.json({ app: "ok", database: "unavailable" }, { status: 503, headers });
  }
}
