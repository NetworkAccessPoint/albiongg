import { NextResponse } from "next/server";
import { z } from "zod";
import { estimateItemPrices, getItemMarketSnapshot } from "@/lib/albion/market";

export const dynamic = "force-dynamic";

const singleSchema = z.object({
  region: z.enum(["asia", "europe", "americas"]).default("asia"),
  item: z.string().regex(/^[A-Z0-9_@]+$/i).max(80).optional(),
  items: z.string().max(1200).optional(),
  quality: z.coerce.number().int().min(1).max(5).default(2),
});

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const parsed = singleSchema.safeParse({
    region: searchParams.get("region") ?? undefined,
    item: searchParams.get("item") ?? undefined,
    items: searchParams.get("items") ?? undefined,
    quality: searchParams.get("quality") ?? undefined,
  });

  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: { message: "잘못된 시세 조회 파라미터입니다." } },
      { status: 400 },
    );
  }

  try {
    if (parsed.data.items) {
      const list = parsed.data.items
        .split(",")
        .map((s) => s.trim())
        .filter((s) => /^[A-Z0-9_@]+$/i.test(s))
        .slice(0, 30);
      const map = await estimateItemPrices(parsed.data.region, list);
      return NextResponse.json({
        ok: true,
        data: Object.fromEntries(map.entries()),
      });
    }

    if (!parsed.data.item) {
      return NextResponse.json(
        { ok: false, error: { message: "item 파라미터가 필요합니다." } },
        { status: 400 },
      );
    }

    const snapshot = await getItemMarketSnapshot(
      parsed.data.region,
      parsed.data.item,
      parsed.data.quality,
    );
    return NextResponse.json({ ok: true, data: snapshot });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          message:
            err instanceof Error ? err.message : "시세 조회에 실패했습니다.",
        },
      },
      { status: 502 },
    );
  }
}
