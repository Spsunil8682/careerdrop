"use server";

import { headers } from "next/headers";
import { AppError } from "@/lib/errors";
import { logger } from "@/lib/logger";
import { clientKey, rateLimit } from "@/lib/ratelimit";
import { submitReportForRef } from "@/services/report.service";
import { reportSchema } from "@/validators/report";

export interface ReportState {
  status: "idle" | "success" | "error";
  message?: string;
  fieldErrors?: Record<string, string>;
}

export async function reportJobAction(_prev: ReportState, form: FormData): Promise<ReportState> {
  // Honeypot: real visitors never see or fill this field.
  if (String(form.get("website") ?? "").trim()) return { status: "success" };

  const parsed = reportSchema.omit({ jobId: true }).safeParse({
    reason: form.get("reason"),
    details: form.get("details") ?? undefined,
    reporterEmail: form.get("reporterEmail") ?? undefined,
  });
  const ref = String(form.get("jobRef") ?? "").slice(0, 300);
  if (!parsed.success || !ref.trim()) {
    const fieldErrors: Record<string, string> = {};
    if (!ref.trim()) fieldErrors.jobRef = "Paste the link to the job you are reporting";
    if (!parsed.success) for (const issue of parsed.error.issues) fieldErrors[String(issue.path[0])] ??= issue.message;
    return { status: "error", message: "Please fix the highlighted fields.", fieldErrors };
  }
  try {
    const rl = await rateLimit({ key: `report:${clientKey(await headers())}`, limit: 5, windowSeconds: 3600 });
    if (!rl.allowed) return { status: "error", message: "You've sent several reports recently. Please try again later." };
    await submitReportForRef(ref, parsed.data);
    return { status: "success" };
  } catch (error) {
    if (error instanceof AppError) return { status: "error", message: error.message, fieldErrors: error.code === "NOT_FOUND" ? { jobRef: error.message } : undefined };
    logger.error("report failed", { error });
    return { status: "error", message: "Something went wrong. Please try again." };
  }
}
