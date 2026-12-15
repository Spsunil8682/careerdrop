import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { hashPassword } from "@/lib/password";
import { LOCKOUT_MINUTES, MAX_FAILED_LOGINS, verifyAdminCredentials } from "@/services/admin-auth.service";
import { resetDatabase } from "../helpers/db";

const PASSWORD = "a-long-test-password-123";
const EMAIL = "admin@test.local";

beforeEach(async () => {
  await resetDatabase();
  await db.admin.create({ data: { email: EMAIL, passwordHash: await hashPassword(PASSWORD) } });
});

describe("verifyAdminCredentials", () => {
  it("signs in with the right password, normalising email case, and records it", async () => {
    const admin = await verifyAdminCredentials("Admin@Test.Local", PASSWORD);
    expect(admin).toMatchObject({ email: EMAIL });
    expect((await db.admin.findFirst())!.lastLoginAt).not.toBeNull();
    expect(await db.auditLog.count({ where: { action: "admin.login" } })).toBe(1);
  });

  it("returns null for wrong password, unknown email and inactive admins alike", async () => {
    expect(await verifyAdminCredentials(EMAIL, "wrong-password-123")).toBeNull();
    expect(await verifyAdminCredentials("nobody@test.local", PASSWORD)).toBeNull();
    await db.admin.updateMany({ data: { isActive: false } });
    expect(await verifyAdminCredentials(EMAIL, PASSWORD)).toBeNull();
  });

  it("locks the account after repeated failures, even for the right password", async () => {
    for (let i = 0; i < MAX_FAILED_LOGINS; i++) expect(await verifyAdminCredentials(EMAIL, "wrong-password-123")).toBeNull();
    const locked = await db.admin.findFirst();
    expect(locked!.lockedUntil).not.toBeNull();
    expect(await verifyAdminCredentials(EMAIL, PASSWORD)).toBeNull();
    expect(await db.auditLog.count({ where: { action: "admin.locked" } })).toBe(1);
  });

  it("unlocks after the lockout period", async () => {
    for (let i = 0; i < MAX_FAILED_LOGINS; i++) await verifyAdminCredentials(EMAIL, "wrong-password-123");
    const later = new Date(Date.now() + (LOCKOUT_MINUTES + 1) * 60_000);
    expect(await verifyAdminCredentials(EMAIL, PASSWORD, later)).not.toBeNull();
    expect((await db.admin.findFirst())!.failedLoginCount).toBe(0);
  });

  it("resets the failure counter after a successful sign-in", async () => {
    await verifyAdminCredentials(EMAIL, "wrong-password-123");
    await verifyAdminCredentials(EMAIL, "wrong-password-123");
    await verifyAdminCredentials(EMAIL, PASSWORD);
    expect((await db.admin.findFirst())!.failedLoginCount).toBe(0);
  });
});
