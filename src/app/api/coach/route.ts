import { NextRequest } from "next/server";
import { AiProviderError } from "@/lib/ai";
import { jsonError, jsonSuccess } from "@/lib/api-envelope";
import {
  CharacterNotFoundError,
  coachTurnRequestSchema,
  runCoachingTurn,
} from "@/lib/coach/coach-service";
import {
  checkCoachRateLimit,
  readBodyWithLimit,
  resolveClientKey,
} from "@/lib/coach/rate-limit";
import { getServerEnv } from "@/lib/env";

export async function POST(request: NextRequest) {
  const env = getServerEnv();
  const clientKey = resolveClientKey(
    request.headers.get("x-forwarded-for"),
    env.COACH_TRUSTED_PROXY_HOPS,
  );

  const rateLimit = checkCoachRateLimit(clientKey);
  if (!rateLimit.allowed) {
    return jsonError(
      "RATE_LIMITED",
      "요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.",
      {
        status: 429,
        headers: {
          "Retry-After": String(rateLimit.retryAfterSeconds),
        },
      },
    );
  }

  const body = await readBodyWithLimit(request, env.COACH_MAX_REQUEST_BYTES);
  if (!body.ok) {
    return jsonError(
      "PAYLOAD_TOO_LARGE",
      `요청 본문 크기가 허용 한도(${env.COACH_MAX_REQUEST_BYTES} bytes)를 초과했습니다.`,
      { status: 413 },
    );
  }

  let bodyJson: unknown;
  try {
    bodyJson = JSON.parse(body.text);
  } catch {
    return jsonError("INVALID_JSON", "유효한 JSON 요청 본문이 필요합니다.", {
      status: 400,
    });
  }

  const parsed = coachTurnRequestSchema.safeParse(bodyJson);
  if (!parsed.success) {
    return jsonError(
      "VALIDATION_ERROR",
      "코칭 요청 입력값이 올바르지 않습니다.",
      {
        status: 400,
        details: parsed.error.flatten(),
      },
    );
  }

  try {
    const result = await runCoachingTurn(parsed.data);
    return jsonSuccess(result, {
      meta: {
        rateLimitRemaining: rateLimit.remaining,
      },
    });
  } catch (err) {
    if (err instanceof AiProviderError) {
      // Validation details can echo raw model output; keep them server-side.
      console.error("[coach] AI provider error", {
        code: err.code,
        details: err.details,
      });
      return jsonError(err.code, err.message, { status: err.statusCode });
    }
    if (err instanceof CharacterNotFoundError) {
      return jsonError(
        "CHARACTER_NOT_FOUND",
        "코칭 대상 캐릭터를 찾을 수 없습니다.",
        { status: 404 },
      );
    }
    console.error("[coach] Unexpected error", err);
    return jsonError(
      "COACH_INTERNAL_ERROR",
      "코칭 추천을 생성하는 중 오류가 발생했습니다.",
      { status: 500 },
    );
  }
}
