import { logger } from "@/lib/logger";
import { DUMMY_HASH, verifyPassword } from "@/lib/password";
import * as admins from "@/repositories/admin.repository";
import * as audit from "@/repositories/audit.repository";
import { SYSTEM_ACTOR } from "@/types/actor";

export const MAX_FAILED_LOGINS = 5;
export const LOCKOUT_MINUTES = 15;

export interface VerifiedAdmin { id: string; email: string; name: string | null }

/**
 * Checks admin credentials. Always runs one bcrypt comparison (against a dummy hash for unknown
 * emails) so response time doesn't reveal which emails exist, and locks the account for a while
 * after repeated failures. Callers get `null` for every kind of failure and can't tell them apart.
 */
export async function verifyAdminCredentials(email: string, password: string, now = new Date()): Promise<VerifiedAdmin | null> {
  const admin = await admins.findAdminByEmail(email);
  const valid = await verifyPassword(password, admin?.passwordHash ?? DUMMY_HASH);
  if (!admin || !admin.isActive) return null;
  if (admin.lockedUntil && admin.lockedUntil > now) return null;

  if (!valid) {
    const failed = admin.failedLoginCount + 1;
    const lock = failed >= MAX_FAILED_LOGINS ? new Date(now.getTime() + LOCKOUT_MINUTES * 60_000) : null;
    await admins.recordFailedLogin(admin.id, lock, lock ? 0 : failed);
    if (lock) {
      logger.warn("admin account locked after failed logins", { adminId: admin.id });
      await audit.writeAudit({ actor: SYSTEM_ACTOR, action: "admin.locked", entityType: "Admin", entityId: admin.id, summary: `Account locked for ${LOCKOUT_MINUTES} minutes after ${MAX_FAILED_LOGINS} failed sign-ins` });
    }
    return null;
  }
  await admins.recordSuccessfulLogin(admin.id);
  await audit.writeAudit({ actor: { type: "ADMIN", id: admin.id, label: admin.email }, action: "admin.login", entityType: "Admin", entityId: admin.id });
  return { id: admin.id, email: admin.email, name: admin.name };
}
