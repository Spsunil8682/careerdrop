import { API_SCOPES, type ApiScope } from "@/config/options";
import { generateApiKey, hashApiKey, isApiScope } from "@/lib/api-keys";
import { AppError } from "@/lib/errors";
import * as audit from "@/repositories/audit.repository";
import * as keys from "@/repositories/apikey.repository";
import type { Actor } from "@/types/actor";

export interface AuthenticatedKey {
  id: string;
  name: string;
  scopes: ApiScope[];
  rateLimitPerMinute: number;
  /** True for a connection minted by the OAuth flow. Those may only reach the endpoints behind the MCP tools. */
  oauth: boolean;
}

/** Creates a key. The plaintext is returned once and never stored. */
export async function createKey(
  input: { name: string; scopes: ApiScope[]; rateLimitPerMinute: number; expiresInDays?: number | null },
  actor: Extract<Actor, { type: "ADMIN" }>,
) {
  const { key, prefix, hash } = generateApiKey();
  const row = await keys.createApiKey({
    name: input.name,
    prefix,
    keyHash: hash,
    scopes: [...new Set(input.scopes)].filter((s) => API_SCOPES.includes(s)),
    rateLimitPerMinute: input.rateLimitPerMinute,
    expiresAt: input.expiresInDays ? new Date(Date.now() + input.expiresInDays * 86_400_000) : null,
    createdById: actor.id,
  });
  await audit.writeAudit({
    actor, action: "apikey.created", entityType: "ApiKey", entityId: row.id,
    summary: `Created API key "${input.name}"`, metadata: { scopes: row.scopes, prefix },
  });
  return { id: row.id, key, prefix };
}

export async function revokeKey(id: string, actor: Actor) {
  const row = await keys.revokeApiKey(id);
  await audit.writeAudit({ actor, action: "apikey.revoked", entityType: "ApiKey", entityId: id, summary: `Revoked API key "${row.name}"` });
}

/** Resolves a presented key to its record, or throws UNAUTHORIZED. Never reveals which check failed. */
export async function authenticateKey(rawKey: string | null, now = new Date()): Promise<AuthenticatedKey> {
  const fail = () => new AppError("UNAUTHORIZED", "Missing or invalid API key. Send it as `Authorization: Bearer <key>`.");
  if (!rawKey) throw fail();
  const row = await keys.findApiKeyByHash(hashApiKey(rawKey));
  if (!row || row.revokedAt || (row.expiresAt && row.expiresAt <= now)) throw fail();
  // OAuth access tokens are short-lived and die with the admin account.
  if (row.oauthGrant && (row.oauthGrant.accessExpiresAt <= now || !row.oauthGrant.admin.isActive)) throw fail();
  // Avoid a write on every request: touch at most once a minute.
  if (!row.lastUsedAt || now.getTime() - row.lastUsedAt.getTime() > 60_000) void keys.touchApiKey(row.id);
  return { id: row.id, name: row.name, scopes: row.scopes.filter(isApiScope), rateLimitPerMinute: row.rateLimitPerMinute, oauth: !!row.oauthGrant };
}

export function requireScope(key: AuthenticatedKey, scope: ApiScope) {
  if (!key.scopes.includes(scope))
    throw new AppError("FORBIDDEN", `This API key does not have the "${scope}" permission.`, { requiredScope: scope });
}

export const apiKeyActor = (key: AuthenticatedKey): Actor => ({ type: "API_KEY", id: key.id, label: key.name });
