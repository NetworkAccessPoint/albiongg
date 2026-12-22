import { z } from "zod";

const serverEnvSchema = z.object({
  ALBION_DATA_PROVIDER: z.enum(["fixture"]).default("fixture"),
  AI_COACH_PROVIDER: z.enum(["fake", "deepseek"]).default("fake"),
  DEEPSEEK_API_BASE_URL: z.string().url().optional(),
  DEEPSEEK_API_KEY: z.string().min(1).optional(),
  DEEPSEEK_MODEL: z.string().min(1).optional(),
  AI_REQUEST_TIMEOUT_MS: z.coerce.number().int().min(1000).max(60000).default(15000),
  AI_MAX_RETRIES: z.coerce.number().int().min(0).max(3).default(1),
  COACH_MAX_REQUEST_BYTES: z.coerce.number().int().min(1024).max(262144).default(32768),
  COACH_RATE_LIMIT_MAX_REQUESTS: z.coerce.number().int().min(1).max(1000).default(30),
  COACH_RATE_LIMIT_WINDOW_MS: z.coerce.number().int().min(1000).max(3600000).default(60000),
  COACH_TRUSTED_PROXY_HOPS: z.coerce.number().int().min(0).max(10).default(0),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

function emptyToUndefined(value: string | undefined): string | undefined {
  if (value === undefined) return undefined;
  const trimmed = value.trim();
  return trimmed.length === 0 ? undefined : trimmed;
}

export function getServerEnv(): ServerEnv {
  return serverEnvSchema.parse({
    ALBION_DATA_PROVIDER: emptyToUndefined(process.env.ALBION_DATA_PROVIDER),
    AI_COACH_PROVIDER: emptyToUndefined(process.env.AI_COACH_PROVIDER),
    DEEPSEEK_API_BASE_URL: emptyToUndefined(process.env.DEEPSEEK_API_BASE_URL),
    DEEPSEEK_API_KEY: emptyToUndefined(process.env.DEEPSEEK_API_KEY),
    DEEPSEEK_MODEL: emptyToUndefined(process.env.DEEPSEEK_MODEL),
    AI_REQUEST_TIMEOUT_MS: emptyToUndefined(process.env.AI_REQUEST_TIMEOUT_MS),
    AI_MAX_RETRIES: emptyToUndefined(process.env.AI_MAX_RETRIES),
    COACH_MAX_REQUEST_BYTES: emptyToUndefined(process.env.COACH_MAX_REQUEST_BYTES),
    COACH_RATE_LIMIT_MAX_REQUESTS: emptyToUndefined(process.env.COACH_RATE_LIMIT_MAX_REQUESTS),
    COACH_RATE_LIMIT_WINDOW_MS: emptyToUndefined(process.env.COACH_RATE_LIMIT_WINDOW_MS),
    COACH_TRUSTED_PROXY_HOPS: emptyToUndefined(process.env.COACH_TRUSTED_PROXY_HOPS),
  });
}
