import { NextResponse } from "next/server";
import { collectKillboardEvents } from "@/lib/albion/killboard-collector";
import type { AlbionRegion } from "@/lib/albion/types";
import { pruneExpiredDbCache } from "@/lib/db-cache";

export const dynamic = "force-dynamic";

export async function GET() {
  const regions: AlbionRegion[] = ["asia", "europe", "americas"];
  const [results, prunedCache] = await Promise.all([
    Promise.all(
      regions.map(async (r) => ({
        region: r,
        inserted: await collectKillboardEvents(r, false),
      })),
    ),
    pruneExpiredDbCache(),
  ]);
  return NextResponse.json({ ok: true, results, prunedCache });
}
