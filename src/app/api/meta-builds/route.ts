import { NextResponse } from "next/server";
import { z } from "zod";
import { getLiveMetaBuilds } from "@/lib/albion/meta-builds";

export const dynamic = "force-dynamic";

const querySchema = z.object({
  q: z.string().max(80).optional(),
  line: z.string().max(50).optional(),
  sort: z.enum(["score", "matches", "winRate", "avgIp", "avgFame"]).default("score"),
  page: z.coerce.number().int().min(1).max(1000).default(1),
  region: z.enum(["asia", "europe", "americas"]).default("asia"),
  scale: z.enum(["all", "solo", "small_scale", "zvz"]).default("all"),
  mode: z.enum(["weapon", "full_build"]).default("weapon"),
  ip: z.enum(["all", "low", "mid", "high"]).default("all"),
});

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const parsed = querySchema.safeParse({
    ...Object.fromEntries(searchParams),
    region: searchParams.get("region") ?? undefined,
    scale: searchParams.get("scale") ?? undefined,
    mode: searchParams.get("mode") ?? undefined,
    ip: searchParams.get("ip") ?? undefined,
  });

  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: { message: "잘못된 조회 파라미터입니다." } },
      { status: 400 },
    );
  }

  try {
    const data = await getLiveMetaBuilds(
      parsed.data.region,
      parsed.data.scale,
      parsed.data.mode,
      parsed.data.ip,
      parsed.data,
    );
    return NextResponse.json({ ok: true, data });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "실시간 킬보드 통계 조회 실패";
    return NextResponse.json(
      { ok: false, error: { message } },
      { status: 502 },
    );
  }
}
