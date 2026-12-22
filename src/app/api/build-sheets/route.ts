import { NextRequest } from "next/server";
import { jsonError, jsonSuccess } from "@/lib/api-envelope";
import {
  BuildSheetError,
  createBuildSheetFromCoachMessage,
  saveBuildSheetRequestSchema,
} from "@/lib/build-sheets/service";

const NOT_FOUND_MESSAGES: Record<BuildSheetError["code"], string> = {
  CHARACTER_NOT_FOUND: "빌드 시트 대상 캐릭터를 찾을 수 없습니다.",
  RECOMMENDATION_NOT_FOUND:
    "저장할 추천을 찾을 수 없습니다. 코칭 추천을 다시 생성해 주세요.",
  PREVIOUS_SHEET_NOT_FOUND: "이전 버전 빌드 시트를 찾을 수 없습니다.",
};

export async function POST(request: NextRequest) {
  let bodyJson: unknown;
  try {
    bodyJson = await request.json();
  } catch {
    return jsonError("INVALID_JSON", "유효한 JSON 본문이 필요합니다.", {
      status: 400,
    });
  }

  const parsed = saveBuildSheetRequestSchema.safeParse(bodyJson);
  if (!parsed.success) {
    return jsonError(
      "VALIDATION_ERROR",
      "빌드 시트 저장 요청 형식이 올바르지 않습니다.",
      {
        status: 400,
        details: parsed.error.flatten(),
      },
    );
  }

  try {
    const created = await createBuildSheetFromCoachMessage(parsed.data);
    return jsonSuccess(
      {
        id: created.id,
        characterId: created.characterId,
        title: created.title,
        version: created.version,
        status: created.status,
        sourceDataVersion: created.sourceDataVersion,
        patchOrDataVersion: created.patchOrDataVersion,
        confidence: created.confidence,
        previousSheetId: created.previousSheetId,
        generatedAt: created.generatedAt.toISOString(),
      },
      { status: 201 },
    );
  } catch (err) {
    if (err instanceof BuildSheetError) {
      return jsonError(err.code, NOT_FOUND_MESSAGES[err.code], { status: 404 });
    }
    console.error("[build-sheets] Unexpected error", err);
    return jsonError(
      "BUILD_SHEET_CREATE_FAILED",
      "빌드 시트를 저장하는 중 오류가 발생했습니다.",
      { status: 500 },
    );
  }
}
