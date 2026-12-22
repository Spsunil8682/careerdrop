import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { siteUrl } from "@/config/site";

/** What an OAuth connection may do. Publishing and expiring are never grantable this way. */
export const OAUTH_SCOPES = ["jobs:read", "jobs:write"] as const;
export type OAuthScope = (typeof OAUTH_SCOPES)[number];

export const ACCESS_TOKEN_TTL_SECONDS = 3600;
export const REFRESH_TOKEN_TTL_SECONDS = 30 * 86_400;
export const AUTH_CODE_TTL_SECONDS = 600;

export const MCP_PATH = "/api/v1/mcp";
/** Canonical identifier of the protected resource (the MCP endpoint). Clients echo it as `resource`. */
export const resourceUrl = () => `${siteUrl()}${MCP_PATH}`;
/** The authorization server issuer. Must match the metadata `issuer` exactly. */
export const issuerUrl = () => siteUrl();

/**
 * An OAuth connection can only reach the endpoints behind the MCP tools. Any other
 * REST endpoint (update, publish, expire, bulk, list) answers 403 for these tokens.
 */
const OAUTH_ALLOWED_ROUTES = new Set([`POST ${MCP_PATH}`, "GET /api/v1/meta", "POST /api/v1/jobs/check-duplicate", "POST /api/v1/jobs", "POST /api/v1/interviews"]);
export function isOAuthRouteAllowed(method: string, pathname: string): boolean {
  return OAUTH_ALLOWED_ROUTES.has(`${method.toUpperCase()} ${pathname.replace(/\/+$/, "") || "/"}`);
}

/**
 * Redirect URIs a dynamically registered client may use. Only ChatGPT's own callbacks, matched
 * exactly on scheme, host and path shape, so registration cannot be used to bounce an admin's
 * authorization code to an attacker's site.
 */
export function isAllowedRedirectUri(value: string): boolean {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  if (url.protocol !== "https:" || url.hostname !== "chatgpt.com" || url.port || url.username || url.password || url.search || url.hash) return false;
  return url.pathname === "/connector_platform_oauth_redirect" || /^\/connector\/oauth\/[A-Za-z0-9_-]{1,100}$/.test(url.pathname);
}

/** RFC 7636, S256 only. */
export function verifyPkce(verifier: string, challenge: string): boolean {
  if (!/^[A-Za-z0-9._~-]{43,128}$/.test(verifier)) return false;
  const computed = Buffer.from(createHash("sha256").update(verifier).digest("base64url"));
  const expected = Buffer.from(challenge);
  return computed.length === expected.length && timingSafeEqual(computed, expected);
}
export const isValidCodeChallenge = (v: string) => /^[A-Za-z0-9_-]{43}$/.test(v);

export const hashSecret = (value: string) => createHash("sha256").update(value).digest("hex");
export function newSecret(prefix: string) {
  const value = `${prefix}${randomBytes(32).toString("base64url")}`;
  return { value, hash: hashSecret(value) };
}
export const ACCESS_PREFIX = "cd_oat_";
export const REFRESH_PREFIX = "cd_ort_";
export const CODE_PREFIX = "cd_oac_";
export const CLIENT_PREFIX = "cdc_";

/** Space-separated scope string → the granted scopes (always a subset of OAUTH_SCOPES; defaults to all). */
export function parseScopes(raw: string | null | undefined): OAuthScope[] | null {
  const wanted = (raw ?? "").split(/\s+/).filter(Boolean);
  if (wanted.length === 0) return [...OAUTH_SCOPES];
  if (!wanted.every((s) => (OAUTH_SCOPES as readonly string[]).includes(s))) return null;
  return [...new Set(wanted)] as OAuthScope[];
}

/** Only ever send the admin back to the consent screen after login, never to an arbitrary URL. */
export function safeLoginNext(value: unknown): string | null {
  return typeof value === "string" && /^\/oauth\/authorize\?[\x21-\x7e]*$/.test(value) && !value.includes("//") ? value : null;
}
