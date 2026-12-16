import { db } from "@/lib/db";

export const createApiKey = (data: {
  name: string; prefix: string; keyHash: string; scopes: string[];
  rateLimitPerMinute: number; expiresAt: Date | null; createdById: string | null;
}) => db.apiKey.create({ data });

export const findApiKeyByHash = (keyHash: string) =>
  db.apiKey.findUnique({
    where: { keyHash },
    include: { oauthGrant: { select: { accessExpiresAt: true, admin: { select: { isActive: true } } } } },
  });

export const listApiKeys = () =>
  db.apiKey.findMany({
    orderBy: { createdAt: "desc" },
    select: {
      id: true, name: true, prefix: true, scopes: true, rateLimitPerMinute: true,
      lastUsedAt: true, expiresAt: true, revokedAt: true, createdAt: true,
      createdBy: { select: { email: true } },
    },
  });

export const revokeApiKey = (id: string) =>
  db.apiKey.update({ where: { id }, data: { revokedAt: new Date() } });

export const touchApiKey = (id: string) =>
  db.apiKey.update({ where: { id }, data: { lastUsedAt: new Date() } }).catch(() => undefined);

/* ── Idempotency ── */

/** Claims an idempotency key. Returns the existing record if the key was already used. */
export async function claimIdempotencyKey(input: { apiKeyId: string; key: string; requestHash: string; expiresAt: Date }) {
  try {
    await db.idempotencyRecord.create({ data: input });
    return null;
  } catch (error) {
    if ((error as { code?: string }).code !== "P2002") throw error;
    const existing = await db.idempotencyRecord.findUnique({
      where: { apiKeyId_key: { apiKeyId: input.apiKeyId, key: input.key } },
    });
    if (existing && existing.expiresAt < new Date()) {
      // Expired: take over the key for this new request.
      await db.idempotencyRecord.delete({ where: { id: existing.id } }).catch(() => undefined);
      return claimIdempotencyKey(input);
    }
    return existing;
  }
}

export const saveIdempotentResponse = (apiKeyId: string, key: string, status: number, body: unknown) =>
  db.idempotencyRecord.update({
    where: { apiKeyId_key: { apiKeyId, key } },
    data: { responseStatus: status, responseBody: body as object },
  });

export const releaseIdempotencyKey = (apiKeyId: string, key: string) =>
  db.idempotencyRecord.deleteMany({ where: { apiKeyId, key } });

export const purgeExpiredIdempotency = (now: Date) =>
  db.idempotencyRecord.deleteMany({ where: { expiresAt: { lt: now } } });

/* ── Rate limiting (fixed window, shared across serverless instances) ── */

export async function incrementBucket(key: string, windowStart: Date): Promise<number> {
  const row = await db.rateLimitBucket.upsert({
    where: { key_windowStart: { key, windowStart } },
    create: { key, windowStart, count: 1 },
    update: { count: { increment: 1 } },
    select: { count: true },
  });
  return row.count;
}

export const purgeOldBuckets = (before: Date) => db.rateLimitBucket.deleteMany({ where: { windowStart: { lt: before } } });
