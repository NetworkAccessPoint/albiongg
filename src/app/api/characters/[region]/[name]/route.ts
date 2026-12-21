import { NextRequest } from "next/server";
import { z } from "zod";
import { syncAndGetCharacterProfile } from "@/lib/albion/character-service";
import type { AlbionRegion } from "@/lib/albion/types";
import { jsonError, jsonSuccess } from "@/lib/api-envelope";

const paramsSchema = z.object({
  region: z.enum(["americas", "europe", "asia"]),
  name: z.string().trim().min(1).max(64),
});

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ region: string; name: string }> },
) {
  const rawParams = await context.params;
  const parsed = paramsSchema.safeParse({
    region: rawParams.region,
    name: decodeURIComponent(rawParams.name),
  });

  if (!parsed.success) {
    return jsonError(
      "INVALID_PARAMS",
      "리전 또는 캐릭터 이름 형식이 올바르지 않습니다.",
      {
        status: 400,
        details: parsed.error.flatten(),
      },
    );
  }

  const profile = await syncAndGetCharacterProfile(
    parsed.data.region as AlbionRegion,
    parsed.data.name,
  );

  if (!profile) {
    return jsonError(
      "CHARACTER_NOT_FOUND",
      "해당 캐릭터를 현재 데이터 소스에서 찾을 수 없습니다.",
      { status: 404 },
    );
  }

  return jsonSuccess(profile);
}
