import { clientKey, rateLimit } from "@/lib/ratelimit";
import { oauthErrorResponse, oauthJson } from "@/lib/oauth-http";
import { OAuthError, registerClient } from "@/services/oauth.service";

/** Dynamic client registration (RFC 7591). Public clients with allowlisted ChatGPT callbacks only. */
export async function POST(request: Request) {
  try {
    const rl = await rateLimit({ key: `oauth-register:${clientKey(request.headers)}`, limit: 10, windowSeconds: 3600 });
    if (!rl.allowed) return oauthJson({ error: "temporarily_unavailable", error_description: "Too many registrations. Try again later." }, 429, { "Retry-After": String(rl.retryAfterSeconds) });
    if (Number(request.headers.get("content-length") ?? 0) > 4096) throw new OAuthError("invalid_client_metadata", "The registration request is too large.");
    const raw = await request.text();
    if (raw.length > 4096) throw new OAuthError("invalid_client_metadata", "The registration request is too large.");
    let body: unknown;
    try {
      body = JSON.parse(raw);
    } catch {
      throw new OAuthError("invalid_client_metadata", "The registration request must be valid JSON.");
    }
    return oauthJson(await registerClient(body), 201);
  } catch (error) {
    return oauthErrorResponse(error);
  }
}
