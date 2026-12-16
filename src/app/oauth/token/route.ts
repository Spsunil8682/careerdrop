import { clientKey, rateLimit } from "@/lib/ratelimit";
import { oauthErrorResponse, oauthJson } from "@/lib/oauth-http";
import { OAuthError, exchangeAuthorizationCode, refreshAccessToken } from "@/services/oauth.service";

/** Token endpoint: authorization_code (with PKCE) and refresh_token grants, for public clients. */
export async function POST(request: Request) {
  try {
    const rl = await rateLimit({ key: `oauth-token:${clientKey(request.headers)}`, limit: 60, windowSeconds: 60 });
    if (!rl.allowed) return oauthJson({ error: "temporarily_unavailable", error_description: "Too many requests." }, 429, { "Retry-After": String(rl.retryAfterSeconds) });
    if (!request.headers.get("content-type")?.includes("application/x-www-form-urlencoded"))
      throw new OAuthError("invalid_request", "Send the request as application/x-www-form-urlencoded.");
    const raw = await request.text();
    if (raw.length > 8192) throw new OAuthError("invalid_request", "The request is too large.");
    const params: Record<string, string | undefined> = {};
    for (const [k, v] of new URLSearchParams(raw)) if (!(k in params)) params[k] = v; // first value wins

    if (params.grant_type === "authorization_code") return oauthJson(await exchangeAuthorizationCode(params));
    if (params.grant_type === "refresh_token") return oauthJson(await refreshAccessToken(params));
    throw new OAuthError("unsupported_grant_type", "Supported grant types: authorization_code, refresh_token.");
  } catch (error) {
    return oauthErrorResponse(error);
  }
}
