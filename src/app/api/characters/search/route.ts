import { NextRequest } from "next/server";
import { z } from "zod";
import { searchCharacters } from "@/lib/albion/character-service";
import type { AlbionRegion } from "@/lib/albion/types";
import { jsonError, jsonSuccess } from "@/lib/api-envelope";

const searchQuerySchema = z.object({
  q: z.string().trim().max(64).default(""),
  region: z.enum(["americas", "europe", "asia"]).optional(),
});

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const rawRegion = searchParams.get("region");

  const parsed = searchQuerySchema.safeParse({
    q: searchParams.get("q") ?? "",
    region: rawRegion && rawRegion !== "all" ? rawRegion : undefined,
  });

  if (!parsed.success) {
    return jsonError("INVALID_QUERY", "검색 요청 파라미터가 올바르지 않습니다.", {
      status: 400,
      details: parsed.error.flatten(),
    });
  }

  const hits = await searchCharacters(
    parsed.data.q,
    parsed.data.region as AlbionRegion | undefined,
  );

  return jsonSuccess({
    query: parsed.data.q,
    region: parsed.data.region ?? "all",
    results: hits,
  });
}
