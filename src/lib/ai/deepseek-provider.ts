import { AiProviderError } from "./errors";
import {
  buildCoachDataPayload,
  buildRepairPrompt,
  SYSTEM_COACH_INSTRUCTIONS,
} from "./prompt-builder";
import type {
  AiCoachProvider,
  CoachGenerationContext,
  RawAiResponse,
} from "./types";

export interface DeepSeekAdapterConfig {
  baseUrl: string;
  apiKey: string;
  model: string;
  timeoutMs: number;
  maxRetries: number;
}

interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class DeepSeekCompatibleCoachProvider implements AiCoachProvider {
  readonly providerName = "deepseek-compatible";
  readonly modelName: string;
  private readonly config: DeepSeekAdapterConfig;

  constructor(config: DeepSeekAdapterConfig) {
    if (!config.baseUrl || !config.apiKey || !config.model) {
      throw new AiProviderError(
        "CONFIG_ERROR",
        "DeepSeek-compatible provider requires DEEPSEEK_API_BASE_URL, DEEPSEEK_API_KEY, and pinned DEEPSEEK_MODEL.",
        { statusCode: 500 },
      );
    }
    this.config = config;
    this.modelName = config.model;
  }

  async generateRawRecommendation(
    context: CoachGenerationContext,
  ): Promise<RawAiResponse> {
    const messages: ChatMessage[] = [
      { role: "system", content: SYSTEM_COACH_INSTRUCTIONS },
      { role: "user", content: buildCoachDataPayload(context) },
    ];
    return this.executeRequest(messages);
  }

  async repairRawRecommendation(
    context: CoachGenerationContext,
    previousInvalidText: string,
    validationIssues: string[],
  ): Promise<RawAiResponse> {
    const messages: ChatMessage[] = [
      { role: "system", content: SYSTEM_COACH_INSTRUCTIONS },
      { role: "user", content: buildCoachDataPayload(context) },
      {
        role: "user",
        content: buildRepairPrompt(previousInvalidText, validationIssues),
      },
    ];
    return this.executeRequest(messages);
  }

  private async executeRequest(messages: ChatMessage[]): Promise<RawAiResponse> {
    const endpoint = `${this.config.baseUrl.replace(/\/+$/, "")}/chat/completions`;
    let attempt = 0;
    let lastError: AiProviderError | null = null;

    while (attempt <= this.config.maxRetries) {
      const controller = new AbortController();
      const timeoutHandle = setTimeout(
        () => controller.abort(),
        this.config.timeoutMs,
      );

      try {
        const response = await fetch(endpoint, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${this.config.apiKey}`,
          },
          body: JSON.stringify({
            model: this.config.model,
            temperature: 0.2,
            max_tokens: 1600,
            response_format: { type: "json_object" },
            messages,
          }),
          signal: controller.signal,
        });

        clearTimeout(timeoutHandle);

        if (response.status === 429) {
          const retryAfterHeader = response.headers.get("retry-after");
          const retryDelayMs = retryAfterHeader
            ? Math.min(5000, Number(retryAfterHeader) * 1000 || 1000)
            : 1000 * (attempt + 1);

          lastError = new AiProviderError(
            "RATE_LIMITED",
            "AI 코치 제공자가 요청 한도(429)를 반환했습니다.",
            { statusCode: 429, retryable: true },
          );

          if (attempt < this.config.maxRetries) {
            attempt += 1;
            await sleep(retryDelayMs);
            continue;
          }
          throw lastError;
        }

        if (response.status >= 500) {
          lastError = new AiProviderError(
            "UPSTREAM_ERROR",
            `AI 코치 업스트림 오류 (HTTP ${response.status})`,
            { statusCode: 502, retryable: true },
          );

          if (attempt < this.config.maxRetries) {
            attempt += 1;
            await sleep(500 * attempt);
            continue;
          }
          throw lastError;
        }

        if (!response.ok) {
          throw new AiProviderError(
            "UPSTREAM_ERROR",
            `AI 코치 요청이 거절되었습니다 (HTTP ${response.status}).`,
            { statusCode: 502, retryable: false },
          );
        }

        const body = (await response.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const content = body.choices?.[0]?.message?.content;
        if (!content || typeof content !== "string") {
          throw new AiProviderError(
            "INVALID_JSON",
            "AI 응답에 유효한 메시지 본문이 없습니다.",
            { statusCode: 502 },
          );
        }

        return {
          rawText: content,
          providerName: this.providerName,
          modelName: this.modelName,
        };
      } catch (err) {
        clearTimeout(timeoutHandle);

        if (err instanceof AiProviderError) {
          throw err;
        }

        const isAbort =
          err instanceof Error &&
          (err.name === "AbortError" || err.message.includes("aborted"));
        if (isAbort) {
          lastError = new AiProviderError(
            "TIMEOUT",
            `AI 코치 응답 시간이 초과되었습니다 (${this.config.timeoutMs}ms).`,
            { statusCode: 504, retryable: true, cause: err },
          );
          if (attempt < this.config.maxRetries) {
            attempt += 1;
            continue;
          }
          throw lastError;
        }

        throw new AiProviderError(
          "UPSTREAM_ERROR",
          "AI 코치 제공자와 통신하는 중 네트워크 오류가 발생했습니다.",
          { statusCode: 502, retryable: false, cause: err },
        );
      }
    }

    throw (
      lastError ??
      new AiProviderError("UPSTREAM_ERROR", "AI 코치 요청에 실패했습니다.")
    );
  }
}
