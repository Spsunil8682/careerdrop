import "server-only";
import { createHash, randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { ZodError } from "zod";
import type { ApiScope } from "@/config/options";
import { extractApiKey } from "@/lib/api-keys";
import { AppError } from "@/lib/errors";
import { isOAuthRouteAllowed } from "@/lib/oauth";
import { logger } from "@/lib/logger";
import { clientKey, rateLimit, type RateLimitResult } from "@/lib/ratelimit";
import * as keys from "@/repositories/apikey.repository";
import { apiKeyActor, authenticateKey, requireScope, type AuthenticatedKey } from "@/services/apikey.service";
import type { Actor } from "@/types/actor";
import { fieldErrors } from "@/validators/common";

export interface ApiContext {
  key: AuthenticatedKey;
  actor: Actor;
  requestId: string;
  /** Parsed JSON body (undefined for requests without one). */
  body: unknown;
  url: URL;
}

export interface ApiResult { status: number; body: unknown; headers?: Record<string, string> }

const MAX_BODY_BYTES = 1_000_000;
const IDEMPOTENCY_TTL_MS = 24 * 3_600_000;
const IDEMPOTENCY_KEY = /^[A-Za-z0-9_.:-]{8,128}$/;

function errorBody(code: string, message: string, requestId: string, details?: Record<string, unknown>) {
  return { error: { code, message, ...(details ? { details } : {}), requestId } };
}

function rateHeaders(rl: RateLimitResult): Record<string, string> {
  return { "X-RateLimit-Limit": String(rl.limit), "X-RateLimit-Remaining": String(rl.remaining), "X-RateLimit-Reset": String(rl.resetAt) };
}

function respond(status: number, body: unknown, requestId: string, extra: Record<string, string> = {}) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store", "X-Request-Id": requestId, ...extra } });
}

function toErrorResponse(error: unknown, requestId: string, extra: Record<string, string>) {
  if (error instanceof AppError) {
    const headers = { ...extra, ...(error.status === 401 ? { "WWW-Authenticate": 'Bearer realm="careerdrop"' } : {}) };
    return { status: error.status, body: errorBody(error.code, error.message, requestId, error.details), headers };
  }
  if (error instanceof ZodError) {
    return { status: 422, body: errorBody("VALIDATION_ERROR", "The request body is invalid. See details.fields for each problem.", requestId, { fields: fieldErrors(error) }), headers: extra };
  }
  logger.error("api request failed", { requestId, error });
  return { status: 500, body: errorBody("INTERNAL_ERROR", "Something went wrong on our side. Retry in a moment.", requestId), headers: extra };
}

async function readJson(request: Request): Promise<unknown> {
  if (request.method === "GET" || request.method === "HEAD") return { raw: "", body: undefined };
  const declared = Number(request.headers.get("content-length") ?? 0);
  if (declared > MAX_BODY_BYTES) throw new AppError("PAYLOAD_TOO_LARGE", "The request body is too large (limit 1 MB).");
  const raw = await request.text();
  if (raw.length > MAX_BODY_BYTES) throw new AppError("PAYLOAD_TOO_LARGE", "The request body is too large (limit 1 MB).");
  if (!raw.trim()) return { raw, body: undefined };
  try {
    return { raw, body: JSON.parse(raw) as unknown };
  } catch {
    throw new AppError("BAD_REQUEST", "The request body must be valid JSON.");
  }
}

/**
 * One wrapper for every /api/v1 endpoint: API-key auth, scope check, rate limiting, JSON parsing,
 * optional idempotency, and uniform structured errors. Route files only contain the endpoint logic.
 */
export async function handleApi(
  request: Request,
  opts: { scope: ApiScope; idempotent?: boolean },
  handler: (ctx: ApiContext) => Promise<ApiResult>,
): Promise<Response> {
  const requestId = request.headers.get("x-request-id")?.slice(0, 64) || randomUUID();
  let rateInfo: Record<string, string> = {};
  let idempotency: { apiKeyId: string; key: string } | null = null;

  try {
    // Coarse per-visitor limit first, so wrong-key guessing is throttled before any key lookup.
    const ipLimit = await rateLimit({ key: `api-ip:${clientKey(request.headers)}`, limit: 300, windowSeconds: 60 });
    if (!ipLimit.allowed) throw new AppError("RATE_LIMITED", "Too many requests. Slow down and retry shortly.", { retryAfterSeconds: ipLimit.retryAfterSeconds });

    const key = await authenticateKey(extractApiKey(request.headers));
    const rl = await rateLimit({ key: `api-key:${key.id}`, limit: key.rateLimitPerMinute, windowSeconds: 60 });
    rateInfo = rateHeaders(rl);
    if (!rl.allowed) {
      rateInfo["Retry-After"] = String(rl.retryAfterSeconds);
      throw new AppError("RATE_LIMITED", `Rate limit of ${rl.limit} requests per minute exceeded.`, { retryAfterSeconds: rl.retryAfterSeconds });
    }
    requireScope(key, opts.scope);
    if (key.oauth && !isOAuthRouteAllowed(request.method, new URL(request.url).pathname))
      throw new AppError("FORBIDDEN", "OAuth connections can only read metadata, check duplicates, create drafts and submit interviews for review.");

    const { raw, body } = (await readJson(request)) as { raw: string; body: unknown };
    const url = new URL(request.url);

    const idemHeader = request.headers.get("idempotency-key");
    if (opts.idempotent && idemHeader) {
      if (!IDEMPOTENCY_KEY.test(idemHeader)) throw new AppError("BAD_REQUEST", "Idempotency-Key must be 8-128 characters: letters, digits, and _ . : -");
      const requestHash = createHash("sha256").update(`${request.method}\n${url.pathname}\n${raw}`).digest("hex");
      const existing = await keys.claimIdempotencyKey({ apiKeyId: key.id, key: idemHeader, requestHash, expiresAt: new Date(Date.now() + IDEMPOTENCY_TTL_MS) });
      if (existing) {
        if (existing.requestHash !== requestHash) throw new AppError("IDEMPOTENCY_KEY_REUSED", "This Idempotency-Key was already used with a different request.");
        if (existing.responseStatus == null) throw new AppError("IDEMPOTENCY_IN_PROGRESS", "A request with this Idempotency-Key is still being processed. Retry shortly.");
        return respond(existing.responseStatus, existing.responseBody, requestId, { ...rateInfo, "Idempotent-Replayed": "true" });
      }
      idempotency = { apiKeyId: key.id, key: idemHeader };
    }

    const result = await handler({ key, actor: apiKeyActor(key), requestId, body, url });
    if (idempotency) await keys.saveIdempotentResponse(idempotency.apiKeyId, idempotency.key, result.status, result.body);
    return respond(result.status, result.body, requestId, { ...rateInfo, ...result.headers });
  } catch (error) {
    const out = toErrorResponse(error, requestId, rateInfo);
    if (idempotency) {
      // Replay client errors (the same request would fail again); let server errors be retried for real.
      if (out.status < 500) await keys.saveIdempotentResponse(idempotency.apiKeyId, idempotency.key, out.status, out.body).catch(() => undefined);
      else await keys.releaseIdempotencyKey(idempotency.apiKeyId, idempotency.key).catch(() => undefined);
    }
    return respond(out.status, out.body, requestId, out.headers);
  }
}
