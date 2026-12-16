import { db } from "@/lib/db";
import {
  ACCESS_PREFIX, ACCESS_TOKEN_TTL_SECONDS, AUTH_CODE_TTL_SECONDS, CLIENT_PREFIX, CODE_PREFIX, OAUTH_SCOPES, REFRESH_PREFIX,
  REFRESH_TOKEN_TTL_SECONDS, hashSecret, isAllowedRedirectUri, isValidCodeChallenge, issuerUrl, newSecret, parseScopes,
  resourceUrl, verifyPkce, type OAuthScope,
} from "@/lib/oauth";
import * as audit from "@/repositories/audit.repository";
import * as repo from "@/repositories/oauth.repository";

/** A protocol error returned to the client as RFC 6749 JSON (or as a redirect error from /authorize). */
export class OAuthError extends Error {
  constructor(public code: string, public description: string, public status = 400) {
    super(description);
  }
}

export interface TokenResponse {
  access_token: string;
  token_type: "Bearer";
  expires_in: number;
  refresh_token: string;
  scope: string;
}

/* ── Dynamic client registration (RFC 7591), public clients only ── */

export async function registerClient(input: unknown) {
  const bad = (d: string) => new OAuthError("invalid_client_metadata", d);
  if (typeof input !== "object" || input === null || Array.isArray(input)) throw bad("The registration request must be a JSON object.");
  const body = input as Record<string, unknown>;
  const uris = body.redirect_uris;
  if (!Array.isArray(uris) || uris.length < 1 || uris.length > 5 || !uris.every((u) => typeof u === "string"))
    throw new OAuthError("invalid_redirect_uri", "redirect_uris must list 1 to 5 URIs.");
  if (!uris.every(isAllowedRedirectUri)) throw new OAuthError("invalid_redirect_uri", "Only ChatGPT callback URLs are accepted.");
  const method = body.token_endpoint_auth_method ?? "none";
  if (method !== "none") throw bad('Only public clients are supported: token_endpoint_auth_method must be "none".');
  const grants = body.grant_types ?? ["authorization_code", "refresh_token"];
  if (!Array.isArray(grants) || !grants.every((g) => g === "authorization_code" || g === "refresh_token")) throw bad("Unsupported grant_types.");
  const rawName = typeof body.client_name === "string" ? body.client_name.replace(/[\u0000-\u001f\u007f<>]/g, "").trim() : "";
  const name = (rawName || "ChatGPT").slice(0, 80);

  const id = newSecret(CLIENT_PREFIX).value.slice(0, CLIENT_PREFIX.length + 24);
  const redirectUris = [...new Set(uris as string[])];
  await repo.createClient({ id, name, redirectUris });
  return {
    client_id: id,
    client_name: name,
    redirect_uris: redirectUris,
    grant_types: ["authorization_code", "refresh_token"],
    response_types: ["code"],
    token_endpoint_auth_method: "none",
    scope: OAUTH_SCOPES.join(" "),
  };
}

/* ── Authorization endpoint ── */

export interface ValidAuthorizeRequest {
  clientId: string;
  clientName: string;
  redirectUri: string;
  codeChallenge: string;
  state: string | null;
  scopes: OAuthScope[];
  resource: string;
}
export type AuthorizeCheck =
  | { ok: true; request: ValidAuthorizeRequest }
  /** The client or redirect URI can't be trusted: show an error page, never redirect. */
  | { ok: false; fatal: string }
  /** Safe to report back to the client's registered redirect URI. */
  | { ok: false; redirectUri: string; state: string | null; error: string; description: string };

export async function checkAuthorizeRequest(p: Record<string, string | undefined>): Promise<AuthorizeCheck> {
  const client = p.client_id ? await repo.findClient(p.client_id) : null;
  if (!client) return { ok: false, fatal: "Unknown client. Reconnect from ChatGPT to start again." };
  if (!p.redirect_uri || !client.redirectUris.includes(p.redirect_uri) || !isAllowedRedirectUri(p.redirect_uri))
    return { ok: false, fatal: "This request's redirect address isn't registered for the client." };
  const state = p.state ?? null;
  const fail = (error: string, description: string): AuthorizeCheck => ({ ok: false, redirectUri: p.redirect_uri!, state, error, description });

  if (p.response_type !== "code") return fail("unsupported_response_type", "response_type must be code.");
  if (!p.code_challenge || !isValidCodeChallenge(p.code_challenge) || p.code_challenge_method !== "S256")
    return fail("invalid_request", "PKCE with code_challenge_method=S256 is required.");
  if (p.resource && p.resource !== resourceUrl()) return fail("invalid_target", "Unknown resource.");
  const scopes = parseScopes(p.scope);
  if (!scopes) return fail("invalid_scope", `Supported scopes: ${OAUTH_SCOPES.join(", ")}.`);
  return {
    ok: true,
    request: { clientId: client.id, clientName: client.name, redirectUri: p.redirect_uri, codeChallenge: p.code_challenge, state, scopes, resource: resourceUrl() },
  };
}

/** Builds the redirect back to the client. `iss` is always included (RFC 9207). */
export function clientRedirect(redirectUri: string, params: Record<string, string | null | undefined>): string {
  const url = new URL(redirectUri);
  for (const [k, v] of Object.entries(params)) if (v) url.searchParams.set(k, v);
  url.searchParams.set("iss", issuerUrl());
  return url.toString();
}

export async function issueAuthorizationCode(req: ValidAuthorizeRequest, adminId: string): Promise<string> {
  const code = newSecret(CODE_PREFIX);
  await repo.createAuthCode({
    codeHash: code.hash, clientId: req.clientId, adminId, redirectUri: req.redirectUri,
    codeChallenge: req.codeChallenge, resource: req.resource, expiresAt: new Date(Date.now() + AUTH_CODE_TTL_SECONDS * 1000),
  });
  return code.value;
}

/* ── Token endpoint ── */

const invalidGrant = (d = "The authorization is invalid, expired, or already used.") => new OAuthError("invalid_grant", d);

export async function exchangeAuthorizationCode(p: Record<string, string | undefined>, now = new Date()): Promise<TokenResponse> {
  const client = p.client_id ? await repo.findClient(p.client_id) : null;
  if (!client) throw new OAuthError("invalid_client", "Unknown client.", 401);
  if (!p.code || !p.redirect_uri || !p.code_verifier) throw new OAuthError("invalid_request", "code, redirect_uri and code_verifier are required.");

  const code = await repo.consumeAuthCode(hashSecret(p.code), now);
  if (!code || code.clientId !== client.id || code.redirectUri !== p.redirect_uri) throw invalidGrant();
  if (!verifyPkce(p.code_verifier, code.codeChallenge)) throw invalidGrant("The PKCE verifier does not match.");
  if (p.resource && p.resource !== code.resource) throw new OAuthError("invalid_target", "Unknown resource.");

  const admin = await db.admin.findUnique({ where: { id: code.adminId }, select: { isActive: true, email: true } });
  if (!admin?.isActive) throw invalidGrant();

  const access = newSecret(ACCESS_PREFIX);
  const refresh = newSecret(REFRESH_PREFIX);
  const grant = await db.$transaction(async (tx) => {
    const key = await tx.apiKey.create({
      data: {
        name: `OAuth: ${client.name}`, prefix: access.value.slice(0, ACCESS_PREFIX.length + 4), keyHash: access.hash,
        scopes: [...OAUTH_SCOPES], rateLimitPerMinute: 60, expiresAt: null, createdById: code.adminId,
      },
    });
    return tx.oAuthGrant.create({
      data: {
        clientId: client.id, adminId: code.adminId, apiKeyId: key.id, refreshHash: refresh.hash,
        accessExpiresAt: new Date(now.getTime() + ACCESS_TOKEN_TTL_SECONDS * 1000),
        refreshExpiresAt: new Date(now.getTime() + REFRESH_TOKEN_TTL_SECONDS * 1000),
      },
    });
  });
  await audit.writeAudit({
    actor: { type: "ADMIN", id: code.adminId, label: admin.email }, action: "oauth.connected", entityType: "ApiKey", entityId: grant.apiKeyId,
    summary: `Connected "${client.name}" over OAuth (read and draft only)`,
  });
  return tokenResponse(access.value, refresh.value);
}

export async function refreshAccessToken(p: Record<string, string | undefined>, now = new Date()): Promise<TokenResponse> {
  const client = p.client_id ? await repo.findClient(p.client_id) : null;
  if (!client) throw new OAuthError("invalid_client", "Unknown client.", 401);
  if (!p.refresh_token) throw new OAuthError("invalid_request", "refresh_token is required.");

  const presented = hashSecret(p.refresh_token);
  const grant = await repo.findGrantByRefreshHash(presented);
  if (!grant || grant.clientId !== client.id) throw invalidGrant();

  if (grant.refreshHash !== presented) {
    // An already-rotated refresh token came back: treat the connection as compromised.
    await db.apiKey.update({ where: { id: grant.apiKeyId }, data: { revokedAt: now } });
    await audit.writeAudit({
      actor: { type: "ADMIN", id: grant.adminId, label: grant.admin.email }, action: "oauth.revoked", entityType: "ApiKey", entityId: grant.apiKeyId,
      summary: "Revoked an OAuth connection: a used refresh token was presented again",
    });
    throw invalidGrant();
  }
  if (grant.apiKey.revokedAt || !grant.admin.isActive || grant.refreshExpiresAt <= now) throw invalidGrant();

  const access = newSecret(ACCESS_PREFIX);
  const refresh = newSecret(REFRESH_PREFIX);
  const rotated = await db.$transaction(async (tx) => {
    // Compare-and-swap on the old refresh hash, so two simultaneous refreshes can't both succeed.
    const claimed = await tx.oAuthGrant.updateMany({
      where: { id: grant.id, refreshHash: presented },
      data: {
        refreshHash: refresh.hash, prevRefreshHash: presented,
        accessExpiresAt: new Date(now.getTime() + ACCESS_TOKEN_TTL_SECONDS * 1000),
        refreshExpiresAt: new Date(now.getTime() + REFRESH_TOKEN_TTL_SECONDS * 1000),
      },
    });
    if (claimed.count !== 1) return false;
    await tx.apiKey.update({ where: { id: grant.apiKeyId }, data: { keyHash: access.hash, prefix: access.value.slice(0, ACCESS_PREFIX.length + 4) } });
    return true;
  });
  if (!rotated) throw invalidGrant();
  return tokenResponse(access.value, refresh.value);
}

function tokenResponse(accessToken: string, refreshToken: string): TokenResponse {
  return { access_token: accessToken, token_type: "Bearer", expires_in: ACCESS_TOKEN_TTL_SECONDS, refresh_token: refreshToken, scope: OAUTH_SCOPES.join(" ") };
}
