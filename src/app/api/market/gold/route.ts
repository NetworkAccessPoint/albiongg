import { NextResponse } from "next/server";
import { z } from "zod";
import { getGoldHistory } from "@/lib/albion/market";

export const dynamic = "force-dynamic";

const schema = z.object({
  region: z.enum(["asia", "europe", "americas"]).default("asia"),
  count: z.coerce.number().int().min(10).max(168).default(48),
});

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const parsed = schema.safeParse({
    region: searchParams.get("region") ?? undefined,
    count: searchParams.get("count") ?? undefined,
  });
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: { message: "잘못된 요청입니다." } },
      { status: 400 },
    );
  }
  const points = await getGoldHistory(parsed.data.region, parsed.data.count);
  return NextResponse.json({ ok: true, data: { region: parsed.data.region, points } });
}
