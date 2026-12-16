import { NextResponse } from "next/server";
import { logger } from "@/lib/logger";
import { OAuthError } from "@/services/oauth.service";

const NO_STORE = { "Cache-Control": "no-store", Pragma: "no-cache" };

export const oauthJson = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  NextResponse.json(body, { status, headers: { ...NO_STORE, ...headers } });

/** RFC 6749 error response. Unexpected failures are logged and reported as a generic server_error. */
export function oauthErrorResponse(error: unknown) {
  if (error instanceof OAuthError) {
    return oauthJson({ error: error.code, error_description: error.description }, error.status);
  }
  logger.error("oauth request failed", { error });
  return oauthJson({ error: "server_error", error_description: "Something went wrong on our side. Try again." }, 500);
}

/** Public, cacheable discovery documents. */
export const discoveryJson = (body: unknown) =>
  NextResponse.json(body, { headers: { "Cache-Control": "public, max-age=300", "Access-Control-Allow-Origin": "*" } });
