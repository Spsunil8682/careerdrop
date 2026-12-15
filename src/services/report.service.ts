import { AppError } from "@/lib/errors";
import { db } from "@/lib/db";
import * as audit from "@/repositories/audit.repository";
import * as reports from "@/repositories/report.repository";
import type { Actor } from "@/types/actor";
import type { ReportInput } from "@/validators/report";
import type { ReportStatus } from "@/config/options";
import { expireJob } from "./job.service";

export async function submitReport(input: ReportInput) {
  const job = await db.job.findFirst({ where: { id: input.jobId, status: { in: ["PUBLISHED", "EXPIRED"] } }, select: { id: true, title: true } });
  if (!job) throw new AppError("NOT_FOUND", "We couldn't find that job. It may have been removed already.");
  // Stop one job being flooded with identical reports.
  if ((await reports.recentReportCount(job.id, new Date(Date.now() - 3_600_000))) >= 10)
    return { id: null, accepted: true };
  const report = await reports.createReport({
    jobId: job.id,
    reason: input.reason,
    details: input.details || undefined,
    reporterEmail: input.reporterEmail || undefined,
  });
  return { id: report.id, accepted: true };
}

export async function resolveReport(
  id: string,
  outcome: Exclude<ReportStatus, "OPEN">,
  actor: Actor,
  opts: { note?: string; expireJob?: boolean } = {},
) {
  const report = await reports.getReport(id);
  if (!report) throw new AppError("NOT_FOUND", "Report not found.");
  if (opts.expireJob && report.job.status === "PUBLISHED") await expireJob(report.jobId, { actor }, `Report: ${report.reason}`);
  await reports.resolveReport(id, outcome, opts.note);
  await audit.writeAudit({
    actor, action: `report.${outcome.toLowerCase()}`, entityType: "JobReport", entityId: id,
    summary: `${outcome === "RESOLVED" ? "Resolved" : "Dismissed"} report on "${report.job.title}"`,
    metadata: { jobId: report.jobId, expiredJob: Boolean(opts.expireJob) },
  });
}

/** Accepts a job page URL or a bare slug, so visitors can paste whatever they have. */
export function slugFromJobRef(ref: string): string | null {
  const trimmed = ref.trim();
  if (!trimmed) return null;
  let path = trimmed;
  try {
    path = new URL(trimmed).pathname;
  } catch {
    // Not a URL: treat as a slug or path.
  }
  const match = /(?:^|\/jobs\/)([a-z0-9]+(?:-[a-z0-9]+)*)\/?$/.exec(path);
  return match?.[1] ?? null;
}

export async function submitReportForRef(ref: string, input: Omit<ReportInput, "jobId">) {
  const slug = slugFromJobRef(ref);
  const job = slug ? await db.job.findFirst({ where: { slug, status: { in: ["PUBLISHED", "EXPIRED"] } }, select: { id: true } }) : null;
  if (!job) throw new AppError("NOT_FOUND", "We couldn't find that job. Paste the link from the job's page on CareerDrop.");
  return submitReport({ ...input, jobId: job.id });
}
