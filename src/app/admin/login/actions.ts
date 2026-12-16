"use server";

import { AuthError } from "next-auth";
import { headers } from "next/headers";
import { signIn } from "@/auth";
import { safeLoginNext } from "@/lib/oauth";
import { clientKey, rateLimit } from "@/lib/ratelimit";
import { loginSchema } from "@/validators/admin";

export interface LoginState { error?: string }

export async function loginAction(_prev: LoginState, form: FormData): Promise<LoginState> {
  const parsed = loginSchema.safeParse({ email: form.get("email"), password: form.get("password") });
  if (!parsed.success) return { error: "Enter a valid email and your password." };

  // Per-visitor throttle on top of the per-account lockout, so one address can't spray many accounts.
  const rl = await rateLimit({ key: `login:${clientKey(await headers())}`, limit: Number(process.env.LOGIN_RATE_LIMIT) || 10, windowSeconds: 900 });
  if (!rl.allowed) return { error: "Too many sign-in attempts. Please wait a few minutes and try again." };

  try {
    await signIn("credentials", { email: parsed.data.email, password: parsed.data.password, redirectTo: safeLoginNext(form.get("next")) ?? "/admin" });
  } catch (error) {
    if (error instanceof AuthError) return { error: "Incorrect email or password, or the account is temporarily locked." };
    throw error; // the success redirect is thrown by Next and must pass through
  }
  return {};
}
