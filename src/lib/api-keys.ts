import { createHash, randomBytes } from "node:crypto";
import { API_SCOPES, type ApiScope } from "@/config/options";

export const API_KEY_PREFIX = "cd_live_";

/** New random key: 256 bits of entropy, shown to the admin once. */
export function generateApiKey(): { key: string; prefix: string; hash: string } {
  const key = `${API_KEY_PREFIX}${randomBytes(32).toString("base64url")}`;
  return { key, prefix: key.slice(0, API_KEY_PREFIX.length + 4), hash: hashApiKey(key) };
}

/** SHA-256 is appropriate here: keys are long random values, not human-chosen passwords. */
export function hashApiKey(key: string): string {
  return createHash("sha256").update(key).digest("hex");
}

/** Reads the key from `Authorization: Bearer …` or `X-API-Key`. */
export function extractApiKey(headers: Headers): string | null {
  const auth = headers.get("authorization");
  if (auth) {
    const match = /^Bearer\s+(\S+)$/i.exec(auth);
    if (match) return match[1];
  }
  return headers.get("x-api-key")?.trim() || null;
}

export const isApiScope = (v: string): v is ApiScope => (API_SCOPES as readonly string[]).includes(v);
