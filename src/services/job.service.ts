import type { Prisma } from "@/generated/prisma/client";
import type { WorkMode, EmploymentType, SalaryPeriod } from "@/config/options";
import { absoluteUrl } from "@/config/site";
import { invalidate, TAGS } from "@/lib/cache";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { deriveJobFields, generateSlug } from "@/lib/job-fields";
import { getPublishIssues, isMethodPublic } from "@/lib/job-rules";
import { logger } from "@/lib/logger";
import { uniqueStrings } from "@/lib/text";
import * as audit from "@/repositories/audit.repository";
import * as catalog from "@/repositories/catalog.repository";
import * as jobs from "@/repositories/job.repository";
import type { Actor } from "@/types/actor";
import { SYSTEM_ACTOR } from "@/types/actor";
import type { ApplicationMethodInput, JobPatch, JobPayload } from "@/validators/job";
import { findDuplicates, type DuplicateMatch } from "./duplicate.service";
import { announceJob } from "./telegram.service";

export interface JobContext {
  actor: Actor;
  requestId?: string;
  now?: Date;
}

export interface SaveOptions {
  /** Publish right after saving. Fails (and saves nothing) if the job is not publishable. */
  publish?: boolean;
  /** The caller has seen the possible-duplicate warning and says this is a different job. */
  confirmNotDuplicate?: boolean;
  /** Publisher approval only covers the specific possible matches reviewed. */
  confirmedPossibleMatchIds?: string[];
}

export const jobUrl = (slug: string) => absoluteUrl(`/jobs/${slug}`);

/* ───────────────────────── Normalised state ───────────────────────── */

/** A job with every optional value made explicit. Create and edit both build one of these. */
interface JobState {
  title: string;
  company: { name: string; websiteUrl: string | null; logoUrl: string | null };
  categorySlug: string | null;
  description: string;
  responsibilities: string[];
  qualifications: string[];
  skills: string[];
  applicationInstructions: string | null;
  experienceMin: number | null;
  experienceMax: number | null;
  salaryMin: number | null;
  salaryMax: number | null;
  salaryCurrency: string | null;
  salaryPeriod: SalaryPeriod | null;
  location: string | null;
  city: string | null;
  state: string | null;
  country: string | null;
  workMode: WorkMode;
  employmentType: EmploymentType;
  sourceSlug: string | null;
  sourceUrl: string | null;
  originalPostedAt: Date | null;
  expiresAt: Date | null;
  applicationMethods: ApplicationMethodInput[];
  isFeatured: boolean;
  seoTitle: string | null;
  seoDescription: string | null;
}

const n = <T>(v: T | null | undefined): T | null => v ?? null;

function payloadToState(p: JobPayload): JobState {
  return {
    title: p.title,
    company: { name: p.company.name, websiteUrl: n(p.company.websiteUrl), logoUrl: n(p.company.logoUrl) },
    categorySlug: n(p.categorySlug),
    description: p.description ?? "",
    responsibilities: p.responsibilities ?? [],
    qualifications: p.qualifications ?? [],
    skills: uniqueStrings(p.skills ?? []),
    applicationInstructions: n(p.applicationInstructions),
    experienceMin: n(p.experienceMin),
    experienceMax: n(p.experienceMax),
    salaryMin: n(p.salaryMin),
    salaryMax: n(p.salaryMax),
    salaryCurrency: n(p.salaryCurrency),
    salaryPeriod: n(p.salaryPeriod),
    location: n(p.location),
    city: n(p.city),
    state: n(p.state),
    country: n(p.country),
    workMode: p.workMode,
    employmentType: p.employmentType,
    sourceSlug: n(p.sourceSlug),
    sourceUrl: n(p.sourceUrl),
    originalPostedAt: n(p.originalPostedAt),
    expiresAt: n(p.expiresAt),
    applicationMethods: p.applicationMethods ?? [],
    isFeatured: p.isFeatured ?? false,
    seoTitle: n(p.seoTitle),
    seoDescription: n(p.seoDescription),
  };
}

function rowToState(row: jobs.JobFullRow): JobState {
  return {
    title: row.title,
    company: { name: row.company.name, websiteUrl: row.company.websiteUrl, logoUrl: row.company.logoUrl },
    categorySlug: row.category?.slug ?? null,
    description: row.description,
    responsibilities: row.responsibilities,
    qualifications: row.qualifications,
    skills: row.skills.map((s) => s.skill.name),
    applicationInstructions: row.applicationInstructions,
    experienceMin: row.experienceMin,
    experienceMax: row.experienceMax,
    salaryMin: row.salaryMin,
    salaryMax: row.salaryMax,
    salaryCurrency: row.salaryCurrency,
    salaryPeriod: row.salaryPeriod,
    location: row.location,
    city: row.city,
    state: row.state,
    country: row.country,
    workMode: row.workMode,
    employmentType: row.employmentType,
    sourceSlug: row.source?.slug ?? null,
    sourceUrl: row.sourceUrl,
    originalPostedAt: row.originalPostedAt,
    expiresAt: row.expiresAt,
    applicationMethods: row.applicationMethods.flatMap((m): ApplicationMethodInput[] => {
      if (m.type === "EXTERNAL_LINK" && m.url) return [{ type: "EXTERNAL_LINK", url: m.url, label: m.label }];
      if (m.type === "EMAIL" && m.email) return [{ type: "EMAIL", email: m.email, publicContactVerified: m.publicContactVerified }];
      if (m.type === "PHONE" && m.phone)
        return [{ type: "PHONE", phone: m.phone, whatsappAuthorized: m.whatsappAuthorized, publicContactVerified: m.publicContactVerified }];
      return [];
    }),
    isFeatured: row.isFeatured,
    seoTitle: row.seoTitle,
    seoDescription: row.seoDescription,
  };
}

/** Applies an edit. A key set to `null` clears the value; an absent key leaves it unchanged. */
function applyPatch(state: JobState, patch: JobPatch): JobState {
  const next: JobState = { ...state };
  const set = <K extends keyof JobState>(key: K, value: JobState[K] | undefined) => {
    if (value !== undefined) next[key] = value;
  };
  set("title", patch.title);
  if (patch.company) {
    next.company = {
      name: patch.company.name,
      websiteUrl: patch.company.websiteUrl === undefined ? state.company.websiteUrl : n(patch.company.websiteUrl),
      logoUrl: patch.company.logoUrl === undefined ? state.company.logoUrl : n(patch.company.logoUrl),
    };
  }
  for (const key of [
    "categorySlug", "applicationInstructions", "experienceMin", "experienceMax", "salaryMin", "salaryMax",
    "salaryCurrency", "salaryPeriod", "location", "city", "state", "country", "sourceSlug", "sourceUrl",
    "originalPostedAt", "expiresAt", "seoTitle", "seoDescription",
  ] as const) {
    if (patch[key] !== undefined) (next as unknown as Record<string, unknown>)[key] = patch[key] ?? null;
  }
  set("description", patch.description);
  set("responsibilities", patch.responsibilities);
  set("qualifications", patch.qualifications);
  if (patch.skills) next.skills = uniqueStrings(patch.skills);
  set("workMode", patch.workMode);
  set("employmentType", patch.employmentType);
  set("applicationMethods", patch.applicationMethods);
  set("isFeatured", patch.isFeatured);
  return next;
}

/* ───────────────────────── Shared helpers ───────────────────────── */

async function resolveCategoryAndSource(state: JobState) {
  const [category, source] = await Promise.all([
    state.categorySlug ? catalog.getCategoryBySlug(state.categorySlug) : null,
    state.sourceSlug ? catalog.getSourceBySlug(state.sourceSlug) : null,
  ]);
  if (state.categorySlug && !category) {
    const valid = (await catalog.listCategories(true)).map((c) => c.slug);
    throw new AppError("UNKNOWN_REFERENCE", `Unknown category "${state.categorySlug}".`, { field: "categorySlug", validValues: valid });
  }
  if (state.sourceSlug && !source) {
    const valid = (await catalog.listSources(true)).map((s) => s.slug);
    throw new AppError("UNKNOWN_REFERENCE", `Unknown source "${state.sourceSlug}".`, { field: "sourceSlug", validValues: valid });
  }
  return { category, source };
}

function assertPublishable(state: JobState, hasCategory: boolean, now: Date) {
  const issues = getPublishIssues({
    title: state.title,
    companyName: state.company.name,
    description: state.description,
    hasCategory,
    applicationMethods: state.applicationMethods.map((m) => ({
      type: m.type,
      url: m.type === "EXTERNAL_LINK" ? m.url : null,
      email: m.type === "EMAIL" ? m.email : null,
      phone: m.type === "PHONE" ? m.phone : null,
      publicContactVerified: m.type === "EXTERNAL_LINK" ? true : m.publicContactVerified,
    })),
  });
  if (state.expiresAt && state.expiresAt <= now)
    issues.push({ field: "description", message: "The application deadline has already passed." });
  if (issues.length) throw new AppError("NOT_PUBLISHABLE", "This job cannot be published yet.", { issues });
}

function throwIfDuplicate(matches: DuplicateMatch[], confirmNotDuplicate?: boolean) {
  const exact = matches.filter((m) => m.level === "exact");
  if (exact.length)
    throw new AppError("DUPLICATE_JOB", "This job already exists.", { matches: exact, existingJobId: exact[0].id });
  if (matches.length && !confirmNotDuplicate)
    throw new AppError(
      "POSSIBLE_DUPLICATE",
      "A very similar job already exists. If this is a different job, repeat the request with confirmNotDuplicate set to true.",
      { matches },
    );
}

function methodRows(methods: ApplicationMethodInput[], now: Date): Omit<Prisma.JobApplicationMethodUncheckedCreateInput, "jobId">[] {
  return methods.map((m) => {
    if (m.type === "EXTERNAL_LINK") return { type: "EXTERNAL_LINK", url: m.url, label: m.label ?? null, publicContactVerified: true, verifiedAt: now };
    if (m.type === "EMAIL")
      return { type: "EMAIL", email: m.email, publicContactVerified: m.publicContactVerified, verifiedAt: m.publicContactVerified ? now : null };
    return {
      type: "PHONE",
      phone: m.phone,
      whatsappAuthorized: m.whatsappAuthorized,
      publicContactVerified: m.publicContactVerified,
      verifiedAt: m.publicContactVerified ? now : null,
    };
  });
}

function isUniqueViolation(error: unknown, field?: string): boolean {
  const e = error as { code?: string; meta?: { target?: unknown } };
  if (e?.code !== "P2002") return false;
  return !field || JSON.stringify(e.meta?.target ?? "").includes(field);
}

/** Writes the job and all its relations inside one transaction, including the audit entry. */
async function persist(
  state: JobState,
  ctx: JobContext,
  mode: { existing: jobs.JobFullRow | null; publish: boolean; action: string; summary: string; metadata?: Prisma.InputJsonValue },
): Promise<jobs.JobFullRow> {
  const now = ctx.now ?? new Date();
  const { category, source } = await resolveCategoryAndSource(state);
  const existing = mode.existing;

  const wasPublished = existing?.status === "PUBLISHED";
  const publishedAt = mode.publish && !wasPublished ? now : (existing?.publishedAt ?? null);
  const status = mode.publish ? "PUBLISHED" : (existing?.status ?? "DRAFT");

  const run = () =>
    db.$transaction(async (tx) => {
      const company = await catalog.upsertCompanyByName(state.company, tx);
      const skills = await catalog.upsertSkills(state.skills, tx);
      const derived = deriveJobFields({
        ...state,
        companyName: company.name,
        categoryName: category?.name,
        skills: skills.map((s) => s.name),
        publishedAt,
      });
      const { sourceSlug: _s, categorySlug: _c, company: _co, skills: _sk, applicationMethods: _am, ...scalar } = state;
      void _s; void _c; void _co; void _sk; void _am;
      const data = {
        ...scalar,
        ...derived,
        companyId: company.id,
        categoryId: category?.id ?? null,
        sourceId: source?.id ?? null,
        status,
        publishedAt,
        expiredAt: status === "EXPIRED" ? (existing?.expiredAt ?? now) : null,
      } satisfies Prisma.JobUncheckedUpdateInput;

      let id: string;
      if (existing) {
        id = existing.id;
        await jobs.updateJobRow(id, data, tx);
      } else {
        const slug = await generateSlug(state.title, company.name, (s) => jobs.slugExists(s, tx));
        id = (await jobs.createJobRow({ ...data, slug, createdVia: ctx.actor.type }, tx)).id;
      }
      await jobs.replaceSkills(id, skills.map((s) => s.id), tx);
      await jobs.replaceApplicationMethods(id, methodRows(state.applicationMethods, now), tx);
      await audit.writeAudit(
        { actor: ctx.actor, action: mode.action, entityType: "Job", entityId: id, summary: mode.summary, metadata: mode.metadata, requestId: ctx.requestId },
        tx,
      );
      if (mode.publish && !wasPublished) {
        await audit.writeAudit(
          { actor: ctx.actor, action: "job.published", entityType: "Job", entityId: id, summary: `Published "${state.title}"`, requestId: ctx.requestId },
          tx,
        );
      }
      return (await jobs.findByIdFull(id, tx))!;
    });

  try {
    return await run();
  } catch (error) {
    if (isUniqueViolation(error, "sourceUrlKey")) {
      throw new AppError("DUPLICATE_JOB", "A job with the same source link already exists.");
    }
    if (isUniqueViolation(error, "slug") && !existing) return run(); // lost a slug race; the retry picks a new suffix
    throw error;
  }
}

/** Tells the Telegram channel about a newly published job. Never throws and never blocks publishing. */
const announce = (job: jobs.JobFullRow, ctx: JobContext) => announceJob(job, { actor: ctx.actor, requestId: ctx.requestId });

function afterWrite(job: { slug: string }, previousSlug?: string) {
  invalidate(TAGS.jobs, TAGS.job(job.slug), TAGS.catalog, ...(previousSlug ? [TAGS.job(previousSlug)] : []));
}

/* ───────────────────────── Public API of the service ───────────────────────── */

export async function checkDuplicate(
  payload: Pick<JobPayload, "title" | "workMode"> & { company: { name: string }; city?: string | null; sourceUrl?: string | null },
  excludeId?: string,
) {
  return findDuplicates({
    title: payload.title,
    companyName: payload.company.name,
    city: payload.city,
    workMode: payload.workMode,
    sourceUrl: payload.sourceUrl,
    excludeId,
  });
}

export async function createJob(payload: JobPayload, ctx: JobContext, opts: SaveOptions = {}): Promise<jobs.JobFullRow> {
  const now = ctx.now ?? new Date();
  const state = payloadToState(payload);
  const { category } = await resolveCategoryAndSource(state);
  if (opts.publish) assertPublishable(state, Boolean(category), now);

  const matches = await findDuplicates({ title: state.title, companyName: state.company.name, city: state.city, workMode: state.workMode, sourceUrl: state.sourceUrl }, now);
  const approved = opts.confirmedPossibleMatchIds && new Set(opts.confirmedPossibleMatchIds);
  throwIfDuplicate(matches, approved
    ? approved.size === matches.length && matches.every((match) => approved.has(match.id))
    : opts.confirmNotDuplicate);

  const job = await persist(state, ctx, {
    existing: null,
    publish: Boolean(opts.publish),
    action: "job.created",
    summary: `Created "${state.title}" at ${state.company.name}${opts.publish ? " and published it" : " as a draft"}`,
  });
  afterWrite(job);
  if (job.status === "PUBLISHED") await announce(job, ctx);
  return job;
}

export async function updateJob(id: string, patch: JobPatch, ctx: JobContext, opts: SaveOptions = {}): Promise<jobs.JobFullRow> {
  const now = ctx.now ?? new Date();
  const existing = await jobs.findByIdFull(id);
  if (!existing) throw new AppError("NOT_FOUND", "Job not found.");
  if (existing.status === "ARCHIVED") throw new AppError("INVALID_STATE", "Archived jobs cannot be edited. Restore it first.");

  const before = rowToState(existing);
  const state = applyPatch(before, patch);
  const { category } = await resolveCategoryAndSource(state);
  const publish = Boolean(opts.publish) || existing.status === "PUBLISHED";
  // A live job must stay publishable after every edit.
  if (publish) assertPublishable(state, Boolean(category), now);

  throwIfDuplicate(
    await findDuplicates({ title: state.title, companyName: state.company.name, city: state.city, workMode: state.workMode, sourceUrl: state.sourceUrl, excludeId: id }, now),
    opts.confirmNotDuplicate,
  );

  const changed = Object.keys(patch).filter((k) => JSON.stringify((patch as Record<string, unknown>)[k]) !== JSON.stringify((before as unknown as Record<string, unknown>)[k]));
  const job = await persist(state, ctx, {
    existing,
    publish,
    action: "job.updated",
    summary: `Edited "${state.title}"`,
    metadata: { changedFields: changed },
  });
  afterWrite(job);
  if (existing.status !== "PUBLISHED" && job.status === "PUBLISHED") await announce(job, ctx);
  return job;
}

async function loadForTransition(id: string) {
  const job = await jobs.findByIdFull(id);
  if (!job) throw new AppError("NOT_FOUND", "Job not found.");
  return job;
}

async function transition(
  job: jobs.JobFullRow,
  data: Prisma.JobUncheckedUpdateInput,
  ctx: JobContext,
  action: string,
  summary: string,
  extra?: Prisma.InputJsonValue,
) {
  const updated = await db.$transaction(async (tx) => {
    await jobs.updateJobRow(job.id, data, tx);
    await audit.writeAudit({ actor: ctx.actor, action, entityType: "Job", entityId: job.id, summary, metadata: extra, requestId: ctx.requestId }, tx);
    return (await jobs.findByIdFull(job.id, tx))!;
  });
  afterWrite(updated);
  return updated;
}

/** Publishes a draft or reopens an expired job. Publishing an already-published job is a no-op. */
export async function publishJob(id: string, ctx: JobContext) {
  const now = ctx.now ?? new Date();
  const job = await loadForTransition(id);
  if (job.status === "PUBLISHED") return { job, changed: false };
  if (job.status === "ARCHIVED") throw new AppError("INVALID_STATE", "Archived jobs must be restored before publishing.");

  const state = rowToState(job);
  assertPublishable(state, Boolean(job.category), now);
  const derived = deriveJobFields({
    ...state,
    companyName: job.company.name,
    categoryName: job.category?.name,
    skills: state.skills,
    publishedAt: now,
  });
  const updated = await transition(
    job,
    { status: "PUBLISHED", publishedAt: now, expiredAt: null, postedAt: derived.postedAt },
    ctx,
    "job.published",
    `Published "${job.title}"`,
  );
  await announce(updated, ctx);
  return { job: updated, changed: true };
}

export async function unpublishJob(id: string, ctx: JobContext) {
  const job = await loadForTransition(id);
  if (job.status === "DRAFT") return { job, changed: false };
  if (job.status === "ARCHIVED") throw new AppError("INVALID_STATE", "Archived jobs are already hidden.");
  return { job: await transition(job, { status: "DRAFT" }, ctx, "job.unpublished", `Unpublished "${job.title}"`), changed: true };
}

export async function expireJob(id: string, ctx: JobContext, reason?: string) {
  const job = await loadForTransition(id);
  if (job.status === "EXPIRED") return { job, changed: false };
  if (job.status !== "PUBLISHED") throw new AppError("INVALID_STATE", `Only published jobs can be marked as expired (this job is ${job.status.toLowerCase()}).`);
  const now = ctx.now ?? new Date();
  return {
    job: await transition(job, { status: "EXPIRED", expiredAt: now }, ctx, "job.expired", `Marked "${job.title}" as expired`, reason ? { reason } : undefined),
    changed: true,
  };
}

export async function archiveJob(id: string, ctx: JobContext) {
  const job = await loadForTransition(id);
  if (job.status === "ARCHIVED") return { job, changed: false };
  const now = ctx.now ?? new Date();
  return { job: await transition(job, { status: "ARCHIVED", archivedAt: now, isFeatured: false }, ctx, "job.archived", `Archived "${job.title}"`), changed: true };
}

export async function restoreJob(id: string, ctx: JobContext) {
  const job = await loadForTransition(id);
  if (job.status !== "ARCHIVED") throw new AppError("INVALID_STATE", "Only archived jobs can be restored.");
  return { job: await transition(job, { status: "DRAFT", archivedAt: null }, ctx, "job.restored", `Restored "${job.title}" as a draft`), changed: true };
}

export async function setFeatured(id: string, featured: boolean, ctx: JobContext) {
  const job = await loadForTransition(id);
  if (job.isFeatured === featured) return { job, changed: false };
  return {
    job: await transition(job, { isFeatured: featured }, ctx, featured ? "job.featured" : "job.unfeatured", `${featured ? "Featured" : "Unfeatured"} "${job.title}"`),
    changed: true,
  };
}

/** Permanently deletes a job and its analytics. Prefer archiving; this cannot be undone. */
export async function deleteJob(id: string, ctx: JobContext) {
  const job = await loadForTransition(id);
  await db.$transaction(async (tx) => {
    await jobs.deleteJobRow(id, tx);
    await audit.writeAudit(
      { actor: ctx.actor, action: "job.deleted", entityType: "Job", entityId: id, summary: `Deleted "${job.title}" (${job.company.name})`, requestId: ctx.requestId },
      tx,
    );
  });
  afterWrite(job);
}

export interface BulkItem {
  payload: JobPayload;
  publish?: boolean;
  confirmNotDuplicate?: boolean;
}

export type BulkResult =
  | { index: number; status: "created"; job: jobs.JobFullRow }
  | { index: number; status: "failed"; error: { code: string; message: string; details?: Record<string, unknown> } };

/** Creates jobs one at a time so duplicates inside the batch are caught too. One failure never stops the rest. */
export async function bulkCreateJobs(items: BulkItem[], ctx: JobContext): Promise<BulkResult[]> {
  const results: BulkResult[] = [];
  for (const [index, item] of items.entries()) {
    try {
      const job = await createJob(item.payload, ctx, { publish: item.publish, confirmNotDuplicate: item.confirmNotDuplicate });
      results.push({ index, status: "created", job });
    } catch (error) {
      if (error instanceof AppError) results.push({ index, status: "failed", error: { code: error.code, message: error.message, details: error.details } });
      else {
        logger.error("bulk create item failed", { index, error });
        results.push({ index, status: "failed", error: { code: "INTERNAL_ERROR", message: "Unexpected error while saving this job." } });
      }
    }
  }
  return results;
}

/** Marks published jobs past their deadline as expired. Run by the scheduled job. */
export async function expireOverdueJobs(now = new Date()) {
  const due = await jobs.expireOverdue(now);
  for (const j of due) {
    await audit.writeAudit({ actor: SYSTEM_ACTOR, action: "job.expired", entityType: "Job", entityId: j.id, summary: "Application deadline passed" });
  }
  if (due.length) invalidate(TAGS.jobs, ...due.map((j) => TAGS.job(j.slug)));
  return due;
}

export const isPublishable = (job: jobs.JobFullRow) =>
  getPublishIssues({
    title: job.title,
    companyName: job.company.name,
    description: job.description,
    hasCategory: Boolean(job.category),
    applicationMethods: job.applicationMethods,
  });

export const publicMethodCount = (job: jobs.JobFullRow) => job.applicationMethods.filter(isMethodPublic).length;
