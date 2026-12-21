export type AiErrorCode =
  | "CONFIG_ERROR"
  | "TIMEOUT"
  | "RATE_LIMITED"
  | "UPSTREAM_ERROR"
  | "INVALID_JSON"
  | "SCHEMA_VALIDATION_FAILED"
  | "REPAIR_FAILED";

export class AiProviderError extends Error {
  readonly code: AiErrorCode;
  readonly statusCode: number;
  readonly retryable: boolean;
  readonly details?: unknown;

  constructor(
    code: AiErrorCode,
    message: string,
    options?: {
      statusCode?: number;
      retryable?: boolean;
      details?: unknown;
      cause?: unknown;
    },
  ) {
    super(message, { cause: options?.cause });
    this.name = "AiProviderError";
    this.code = code;
    this.statusCode = options?.statusCode ?? 502;
    this.retryable = options?.retryable ?? false;
    this.details = options?.details;
  }
}
