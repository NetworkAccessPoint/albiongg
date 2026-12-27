import { getServerEnv } from "@/lib/env";
import { DeepSeekCompatibleCoachProvider } from "./deepseek-provider";
import { AiProviderError } from "./errors";
import { FakeAiCoachProvider } from "./fake-provider";
import type { AiCoachProvider } from "./types";

export function getAiCoachProvider(): AiCoachProvider {
  const env = getServerEnv();
  if (env.AI_COACH_PROVIDER === "deepseek") {
    if (
      !env.DEEPSEEK_API_BASE_URL ||
      !env.DEEPSEEK_API_KEY ||
      !env.DEEPSEEK_MODEL
    ) {
      throw new AiProviderError(
        "CONFIG_ERROR",
        "AI_COACH_PROVIDER=deepseek 사용 시 DEEPSEEK_API_BASE_URL, DEEPSEEK_API_KEY, DEEPSEEK_MODEL 환경 변수가 필요합니다.",
        { statusCode: 500 },
      );
    }

    return new DeepSeekCompatibleCoachProvider({
      baseUrl: env.DEEPSEEK_API_BASE_URL,
      apiKey: env.DEEPSEEK_API_KEY,
      model: env.DEEPSEEK_MODEL,
      timeoutMs: env.AI_REQUEST_TIMEOUT_MS,
      maxRetries: env.AI_MAX_RETRIES,
    });
  }

  return new FakeAiCoachProvider();
}

export * from "./errors";
export * from "./guardrails";
export * from "./schemas";
export * from "./types";
export * from "./orchestrator";
export { FakeAiCoachProvider } from "./fake-provider";
export { DeepSeekCompatibleCoachProvider } from "./deepseek-provider";
