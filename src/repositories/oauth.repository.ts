import { db } from "@/lib/db";

export const createClient = (data: { id: string; name: string; redirectUris: string[] }) => db.oAuthClient.create({ data });
export const findClient = (id: string) => db.oAuthClient.findUnique({ where: { id } });

export const createAuthCode = (data: {
  codeHash: string; clientId: string; adminId: string; redirectUri: string; codeChallenge: string; resource: string; expiresAt: Date;
}) => db.oAuthAuthCode.create({ data });

/** Atomically marks a code used. Returns the code only for the first caller, so a code can't be replayed. */
export async function consumeAuthCode(codeHash: string, now: Date) {
  const code = await db.oAuthAuthCode.findUnique({ where: { codeHash } });
  if (!code) return null;
  const claimed = await db.oAuthAuthCode.updateMany({ where: { id: code.id, usedAt: null, expiresAt: { gt: now } }, data: { usedAt: now } });
  return claimed.count === 1 ? code : null;
}

export const findGrantByRefreshHash = (hash: string) =>
  db.oAuthGrant.findFirst({
    where: { OR: [{ refreshHash: hash }, { prevRefreshHash: hash }] },
    include: { apiKey: { select: { id: true, revokedAt: true } }, admin: { select: { isActive: true, email: true } } },
  });

export const purgeExpiredOAuth = (now: Date) =>
  db.oAuthAuthCode.deleteMany({ where: { expiresAt: { lt: new Date(now.getTime() - 86_400_000) } } });
