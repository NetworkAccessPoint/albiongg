import { NextRequest } from "next/server";
import { z } from "zod";
import { jsonError, jsonSuccess } from "@/lib/api-envelope";
import { getBuildSheetDetail } from "@/lib/build-sheets/service";

const idSchema = z.string().trim().min(1).max(64);

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const parsed = idSchema.safeParse(id);
  if (!parsed.success) {
    return jsonError("INVALID_ID", "유효하지 않은 빌드 시트 ID입니다.", {
      status: 400,
    });
  }

  const detail = await getBuildSheetDetail(parsed.data);
  if (!detail) {
    return jsonError("NOT_FOUND", "빌드 시트를 찾을 수 없습니다.", {
      status: 404,
    });
  }

  return jsonSuccess(detail);
}
