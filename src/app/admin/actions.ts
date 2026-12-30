"use server";

import { z } from "zod";
import { buildSocialPosts } from "@/lib/social";
import { AppError } from "@/lib/errors";
import { toPublicJob } from "@/lib/job-dto";
import * as jobs from "@/services/job.service";
import * as catalog from "@/services/catalog.service";
import * as reports from "@/services/report.service";
import * as telegram from "@/services/telegram.service";
import * as keys from "@/services/apikey.service";
import * as jobRepo from "@/repositories/job.repository";
import { REPORT_STATUSES } from "@/config/options";
import { apiKeyFormSchema, categoryFormSchema, communitySettingsSchema, companyFormSchema, sourceFormSchema } from "@/validators/admin";
import { jobPayloadSchema } from "@/validators/job";
import { guarded, type ActionResult } from "./_lib/result";

const id = z.string().min(1).max(40);

/* ───────── Jobs ───────── */

export interface SavedJob { id: string; slug: string; status: string; url: string }

/** Saves a job from the admin form. `intent: "publish"` publishes if (and only if) the job passes the publish checks. */
export async function saveJobAction(input: { id?: string; intent: "draft" | "publish"; confirmNotDuplicate?: boolean; payload: unknown }): Promise<ActionResult<SavedJob>> {
  return guarded<SavedJob>(async (admin) => {
    const payload = jobPayloadSchema.parse(input.payload);
    const opts = { publish: input.intent === "publish", confirmNotDuplicate: input.confirmNotDuplicate };
    const job = input.id
      ? await jobs.updateJob(id.parse(input.id), payload, { actor: admin.actor }, opts)
      : await jobs.createJob(payload, { actor: admin.actor }, opts);
    return { message: job.status === "PUBLISHED" ? "Saved and published" : "Saved as draft", data: { id: job.id, slug: job.slug, status: job.status, url: jobs.jobUrl(job.slug) } };
  });
}

export async function checkDuplicateAction(input: { title: string; companyName: string; city?: string | null; workMode: "ONSITE" | "HYBRID" | "REMOTE"; sourceUrl?: string | null; excludeId?: string }) {
  return guarded(async () => {
    const parsed = z.object({ title: z.string().min(3).max(160), companyName: z.string().min(2).max(120), city: z.string().max(80).nullish(), workMode: z.enum(["ONSITE", "HYBRID", "REMOTE"]), sourceUrl: z.string().max(2000).nullish(), excludeId: z.string().max(40).optional() }).parse(input);
    const result = await jobs.checkDuplicate({ title: parsed.title, workMode: parsed.workMode, company: { name: parsed.companyName }, city: parsed.city, sourceUrl: parsed.sourceUrl }, parsed.excludeId);
    return { data: result };
  });
}

type Lifecycle = "publish" | "unpublish" | "expire" | "archive" | "restore" | "feature" | "unfeature" | "delete";

export async function jobLifecycleAction(jobId: string, action: Lifecycle): Promise<ActionResult> {
  return guarded(async (admin) => {
    const ctx = { actor: admin.actor };
    const jid = id.parse(jobId);
    switch (action) {
      case "publish": await jobs.publishJob(jid, ctx); return { message: "Published" };
      case "unpublish": await jobs.unpublishJob(jid, ctx); return { message: "Moved to drafts" };
      case "expire": await jobs.expireJob(jid, ctx, "Marked expired by admin"); return { message: "Marked as expired" };
      case "archive": await jobs.archiveJob(jid, ctx); return { message: "Archived" };
      case "restore": await jobs.restoreJob(jid, ctx); return { message: "Restored as a draft" };
      case "feature": await jobs.setFeatured(jid, true, ctx); return { message: "Marked as featured" };
      case "unfeature": await jobs.setFeatured(jid, false, ctx); return { message: "Removed from featured" };
      case "delete": await jobs.deleteJob(jid, ctx); return { message: "Deleted" };
      default: throw new AppError("BAD_REQUEST", "Unknown action");
    }
  });
}

/** Applies one lifecycle action to many jobs. Each job succeeds or fails on its own. */
export async function bulkLifecycleAction(ids: string[], action: Exclude<Lifecycle, "restore" | "delete">): Promise<ActionResult<{ done: number; failed: number }>> {
  return guarded(async (admin) => {
    const list = z.array(id).min(1).max(100).parse(ids);
    let done = 0;
    let failed = 0;
    for (const jid of list) {
      try {
        const ctx = { actor: admin.actor };
        if (action === "publish") await jobs.publishJob(jid, ctx);
        else if (action === "unpublish") await jobs.unpublishJob(jid, ctx);
        else if (action === "expire") await jobs.expireJob(jid, ctx, "Bulk action");
        else if (action === "archive") await jobs.archiveJob(jid, ctx);
        else if (action === "feature") await jobs.setFeatured(jid, true, ctx);
        else await jobs.setFeatured(jid, false, ctx);
        done++;
      } catch {
        failed++;
      }
    }
    return { message: failed ? `${done} updated, ${failed} could not be changed` : `${done} updated`, data: { done, failed } };
  });
}

const bulkItem = z.object({ publish: z.boolean().optional(), confirmNotDuplicate: z.boolean().optional(), job: z.unknown() });

/** Bulk import from pasted JSON: an array of job payloads (optionally `{ job, publish }` wrappers). */
export async function bulkImportAction(json: string): Promise<ActionResult<{ results: { index: number; title: string; status: "created" | "failed"; message: string; id?: string }[] }>> {
  return guarded(async (admin) => {
    let raw: unknown;
    try { raw = JSON.parse(json); } catch { throw new AppError("BAD_REQUEST", "That isn't valid JSON. Check for missing commas or quotes."); }
    const list = Array.isArray(raw) ? raw : (raw as { jobs?: unknown })?.jobs;
    if (!Array.isArray(list) || list.length === 0) throw new AppError("BAD_REQUEST", "Provide a JSON array of jobs (or an object with a \"jobs\" array).");
    if (list.length > 50) throw new AppError("PAYLOAD_TOO_LARGE", "Import at most 50 jobs at a time.");

    const results: { index: number; title: string; status: "created" | "failed"; message: string; id?: string }[] = [];
    const items: jobs.BulkItem[] = [];
    const positions: number[] = [];
    list.forEach((entry, index) => {
      const wrapper = bulkItem.safeParse(entry);
      const isWrapped = wrapper.success && (entry as Record<string, unknown>).job !== undefined;
      const candidate = isWrapped ? (wrapper.data as { job: unknown }).job : entry;
      const parsed = jobPayloadSchema.safeParse(candidate);
      const title = String((candidate as { title?: unknown })?.title ?? `Item ${index + 1}`);
      if (!parsed.success) {
        const first = parsed.error.issues[0];
        results.push({ index, title, status: "failed", message: `${first?.path.join(".") || "payload"}: ${first?.message}` });
        return;
      }
      items.push({ payload: parsed.data, publish: isWrapped ? wrapper.data?.publish : false, confirmNotDuplicate: isWrapped ? wrapper.data?.confirmNotDuplicate : false });
      positions.push(index);
    });
    const created = await jobs.bulkCreateJobs(items, { actor: admin.actor });
    for (const r of created) {
      const index = positions[r.index]!;
      const title = items[r.index]!.payload.title;
      if (r.status === "created") results.push({ index, title, status: "created", message: r.job.status === "PUBLISHED" ? "Published" : "Saved as draft", id: r.job.id });
      else results.push({ index, title, status: "failed", message: r.error.message });
    }
    results.sort((a, b) => a.index - b.index);
    const ok = results.filter((r) => r.status === "created").length;
    return { message: `${ok} of ${results.length} imported`, data: { results } };
  });
}

export async function socialPostsAction(jobId: string): Promise<ActionResult<{ linkedin: string; whatsapp: string; telegram: string; x: string }>> {
  return guarded(async () => {
    const row = await jobRepo.findByIdFull(id.parse(jobId));
    if (!row) throw new AppError("NOT_FOUND", "Job not found.");
    const posts = buildSocialPosts(toPublicJob(row), jobs.jobUrl(row.slug));
    return { data: posts };
  });
}

/** Posts (or re-posts) a published job to the Telegram channel. */
export async function postToTelegramAction(jobId: string): Promise<ActionResult> {
  return guarded(async (admin) => {
    const row = await jobRepo.findByIdFull(id.parse(jobId));
    if (!row) throw new AppError("NOT_FOUND", "Job not found.");
    if (row.status !== "PUBLISHED") throw new AppError("INVALID_STATE", "Only published jobs can be posted to Telegram.");
    const result = await telegram.announceJob(row, { actor: admin.actor }, { force: true });
    if (result.status === "posted") return { message: "Posted to Telegram" };
    throw new AppError("BAD_REQUEST", result.status === "failed" ? result.error : result.reason);
  });
}

/** Sends a test message to the channel so setup can be confirmed. */
export async function telegramTestAction(): Promise<ActionResult> {
  return guarded(async () => {
    const result = await telegram.sendTelegramTest();
    if (!result.ok) throw new AppError("BAD_REQUEST", result.error);
    return { message: "Test message sent. Check your Telegram channel." };
  });
}

/* ───────── Catalogue ───────── */

export async function saveCategoryAction(input: { id?: string; values: unknown }): Promise<ActionResult> {
  return guarded(async (admin) => {
    const values = categoryFormSchema.parse(input.values);
    if (input.id) await catalog.updateCategory(id.parse(input.id), values, admin.actor);
    else await catalog.createCategory(values, admin.actor);
    return { message: "Category saved" };
  });
}
export async function deleteCategoryAction(categoryId: string): Promise<ActionResult> {
  return guarded(async (admin) => { await catalog.deleteCategory(id.parse(categoryId), admin.actor); return { message: "Category deleted" }; });
}
export async function saveSourceAction(input: { id?: string; values: unknown }): Promise<ActionResult> {
  return guarded(async (admin) => {
    const values = sourceFormSchema.parse(input.values);
    if (input.id) await catalog.updateSource(id.parse(input.id), values, admin.actor);
    else await catalog.createSource(values, admin.actor);
    return { message: "Source saved" };
  });
}
export async function deleteSourceAction(sourceId: string): Promise<ActionResult> {
  return guarded(async (admin) => { await catalog.deleteSource(id.parse(sourceId), admin.actor); return { message: "Source deleted" }; });
}
export async function saveCompanyAction(input: { id: string; values: unknown }): Promise<ActionResult> {
  return guarded(async (admin) => { await catalog.updateCompany(id.parse(input.id), companyFormSchema.parse(input.values), admin.actor); return { message: "Company saved" }; });
}
export async function saveCommunityAction(values: unknown): Promise<ActionResult> {
  return guarded(async (admin) => { await catalog.saveCommunitySettings(communitySettingsSchema.parse(values), admin.actor); return { message: "Community links saved" }; });
}

/* ───────── Reports & API keys ───────── */

export async function resolveReportAction(input: { id: string; outcome: (typeof REPORT_STATUSES)[number]; expireJob?: boolean; note?: string }): Promise<ActionResult> {
  return guarded(async (admin) => {
    const p = z.object({ id, outcome: z.enum(["RESOLVED", "DISMISSED"]), expireJob: z.boolean().optional(), note: z.string().max(500).optional() }).parse(input);
    await reports.resolveReport(p.id, p.outcome, admin.actor, { note: p.note, expireJob: p.expireJob });
    return { message: p.outcome === "RESOLVED" ? "Report resolved" : "Report dismissed" };
  });
}

export async function createApiKeyAction(values: unknown): Promise<ActionResult<{ key: string; prefix: string }>> {
  return guarded(async (admin) => {
    const parsed = apiKeyFormSchema.parse(values);
    const created = await keys.createKey(parsed, { type: "ADMIN", id: admin.id, label: admin.email });
    return { message: "API key created", data: { key: created.key, prefix: created.prefix } };
  });
}
export async function revokeApiKeyAction(keyId: string): Promise<ActionResult> {
  return guarded(async (admin) => { await keys.revokeKey(id.parse(keyId), admin.actor); return { message: "API key revoked" }; });
}
