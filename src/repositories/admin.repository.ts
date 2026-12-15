import { db } from "@/lib/db";

export const findAdminByEmail = (email: string) => db.admin.findUnique({ where: { email: email.toLowerCase() } });
export const findAdminById = (id: string) => db.admin.findUnique({ where: { id }, select: { id: true, email: true, name: true, isActive: true } });

export const recordFailedLogin = (id: string, lockUntil: Date | null, failed: number) =>
  db.admin.update({ where: { id }, data: { failedLoginCount: failed, lockedUntil: lockUntil } });

export const recordSuccessfulLogin = (id: string) =>
  db.admin.update({ where: { id }, data: { failedLoginCount: 0, lockedUntil: null, lastLoginAt: new Date() } });
