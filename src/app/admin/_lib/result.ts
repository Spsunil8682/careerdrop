import { ZodError } from "zod";
import { assertAdmin, type AdminSession } from "@/lib/admin-guard";
import { AppError } from "@/lib/errors";
import { logger } from "@/lib/logger";
import { fieldErrors } from "@/validators/common";

export type ActionResult<T = undefined> =
  | { ok: true; message?: string; data?: T }
  | { ok: false; error: string; code?: string; fieldErrors?: Record<string, string>; details?: Record<string, unknown> };

/**
 * Wraps every admin server action: checks the admin session first (a server action is a public
 * POST endpoint, so it must authorise itself), then turns expected failures into messages.
 */
export async function guarded<T = undefined>(fn: (admin: AdminSession) => Promise<{ message?: string; data?: T } | void>): Promise<ActionResult<T>> {
  try {
    const admin = await assertAdmin();
    const out = await fn(admin);
    return { ok: true, message: out?.message, data: out?.data };
  } catch (error) {
    if (error instanceof AppError) return { ok: false, error: error.message, code: error.code, details: error.details };
    if (error instanceof ZodError) return { ok: false, error: "Please fix the highlighted fields.", code: "VALIDATION_ERROR", fieldErrors: fieldErrors(error) };
    // Next.js control-flow errors (redirect/notFound) must pass through.
    if (error instanceof Error && "digest" in error && String((error as { digest?: string }).digest).startsWith("NEXT_")) throw error;
    logger.error("admin action failed", { error });
    return { ok: false, error: "Something went wrong. Please try again." };
  }
}
