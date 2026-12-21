import { NextRequest } from "next/server";
import { jsonError, jsonSuccess } from "@/lib/api-envelope";
import {
  createBuildSheet,
  createBuildSheetInputSchema,
} from "@/lib/build-sheets/service";

export async function POST(request: NextRequest) {
  let bodyJson: unknown;
  try {
    bodyJson = await request.json();
  } catch {
    return jsonError("INVALID_JSON", "유효한 JSON 본문이 필요합니다.", {
      status: 400,
    });
  }

  const parsed = createBuildSheetInputSchema.safeParse(bodyJson);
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
    const created = await createBuildSheet(parsed.data);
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
  } catch {
    return jsonError(
      "BUILD_SHEET_CREATE_FAILED",
      "빌드 시트를 저장하는 중 오류가 발생했습니다.",
      { status: 500 },
    );
  }
}
