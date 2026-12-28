import { NextResponse } from "next/server";
import { collectKillboardEvents } from "@/lib/albion/killboard-collector";
import type { AlbionRegion } from "@/lib/albion/types";

export const dynamic = "force-dynamic";

export async function GET() {
  const regions: AlbionRegion[] = ["asia", "europe", "americas"];
  const results = await Promise.all(
    regions.map(async (r) => ({
      region: r,
      inserted: await collectKillboardEvents(r, false),
    })),
  );
  return NextResponse.json({ ok: true, results });
}
