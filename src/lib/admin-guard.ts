import "server-only";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { auth } from "@/auth";
import { AppError } from "@/lib/errors";
import * as admins from "@/repositories/admin.repository";
import type { Actor } from "@/types/actor";

export interface AdminSession { id: string; email: string; name: string | null; actor: Actor }

export async function currentAdmin(): Promise<AdminSession | null> {
  // Auth.js generates random values while building its config; marking this as request-time work
  // keeps it out of the build-time prerender, where random values are not allowed.
  await connection();
  const session = await auth();
  const id = session?.user?.id;
  if (!id) return null;
  // The token alone isn't trusted: the admin must still exist and be active.
  const admin = await admins.findAdminById(id);
  if (!admin?.isActive) return null;
  return { id: admin.id, email: admin.email, name: admin.name, actor: { type: "ADMIN", id: admin.id, label: admin.email } };
}

/** For admin pages: redirects to the login page when not signed in. Call at the top of every admin page. */
export async function requireAdmin(): Promise<AdminSession> {
  const admin = await currentAdmin();
  if (!admin) redirect("/admin/login");
  return admin;
}

/** For server actions and route handlers: throws instead of redirecting. */
export async function assertAdmin(): Promise<AdminSession> {
  const admin = await currentAdmin();
  if (!admin) throw new AppError("UNAUTHORIZED", "Please sign in again.");
  return admin;
}
