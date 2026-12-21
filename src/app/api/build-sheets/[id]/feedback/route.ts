import { NextRequest } from "next/server";
import { z } from "zod";
import { jsonError, jsonSuccess } from "@/lib/api-envelope";
import {
  addBuildSheetFeedback,
  createFeedbackInputSchema,
} from "@/lib/build-sheets/service";

const idSchema = z.string().trim().min(1).max(64);

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const parsedId = idSchema.safeParse(id);
  if (!parsedId.success) {
    return jsonError("INVALID_ID", "유효하지 않은 빌드 시트 ID입니다.", {
      status: 400,
    });
  }

  let bodyJson: unknown;
  try {
    bodyJson = await request.json();
  } catch {
    return jsonError("INVALID_JSON", "유효한 JSON 본문이 필요합니다.", {
      status: 400,
    });
  }

  const parsedBody = createFeedbackInputSchema.safeParse(bodyJson);
  if (!parsedBody.success) {
    return jsonError(
      "VALIDATION_ERROR",
      "피드백 입력값이 올바르지 않습니다.",
      {
        status: 400,
        details: parsedBody.error.flatten(),
      },
    );
  }

  const feedback = await addBuildSheetFeedback(parsedId.data, parsedBody.data);
  if (!feedback) {
    return jsonError("NOT_FOUND", "대상 빌드 시트를 찾을 수 없습니다.", {
      status: 404,
    });
  }

  return jsonSuccess(feedback, { status: 201 });
}
