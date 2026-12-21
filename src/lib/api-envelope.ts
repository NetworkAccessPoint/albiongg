import { NextResponse } from "next/server";

export interface ApiErrorPayload {
  code: string;
  message: string;
  details?: unknown;
}

export interface ApiSuccessEnvelope<T> {
  ok: true;
  data: T;
  meta?: Record<string, unknown>;
}

export interface ApiErrorEnvelope {
  ok: false;
  error: ApiErrorPayload;
}

export function jsonSuccess<T>(
  data: T,
  options?: { status?: number; meta?: Record<string, unknown> },
): NextResponse<ApiSuccessEnvelope<T>> {
  return NextResponse.json(
    {
      ok: true,
      data,
      ...(options?.meta ? { meta: options.meta } : {}),
    },
    { status: options?.status ?? 200 },
  );
}

export function jsonError(
  code: string,
  message: string,
  options?: { status?: number; details?: unknown; headers?: Record<string, string> },
): NextResponse<ApiErrorEnvelope> {
  return NextResponse.json(
    {
      ok: false,
      error: {
        code,
        message,
        ...(options?.details !== undefined ? { details: options.details } : {}),
      },
    },
    {
      status: options?.status ?? 400,
      headers: options?.headers,
    },
  );
}
