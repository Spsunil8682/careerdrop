import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import * as svc from "@/services/job.service";
import { jobPatchSchema } from "@/validators/job";
import { admin, payload, resetDatabase } from "../helpers/db";

const ctx = { actor: admin };
const expectError = async (p: Promise<unknown>, code: string) => {
  const err = await p.then(() => null, (e) => e);
  expect(err).toBeInstanceOf(AppError);
  expect((err as AppError).code).toBe(code);
  return err as AppError;
};

beforeEach(resetDatabase);

describe("createJob", () => {
  it("saves a draft with derived fields, relations and an audit entry", async () => {
    const job = await svc.createJob(payload(), ctx);
    expect(job).toMatchObject({
      status: "DRAFT", publishedAt: null, citySlug: "bengaluru", salaryMinAnnualInr: 1_200_000, salaryMaxAnnualInr: 1_800_000,
      sourceUrlKey: "linkedin.com/jobs/view/3912345678", createdVia: "ADMIN",
    });
    expect(job.slug).toBe("frontend-developer-acme-technologies-pvt-ltd");
    expect(job.skills.map((s) => s.skill.name).sort()).toEqual(["React", "TypeScript"]);
    expect(job.searchText).toContain("react");
    expect(job.category?.slug).toBe("frontend-development");
    expect(job.applicationMethods).toHaveLength(1);

    const log = await db.auditLog.findMany({ where: { entityId: job.id } });
    expect(log.map((l) => l.action)).toEqual(["job.created"]);
    expect(log[0]).toMatchObject({ actorType: "ADMIN", actorLabel: "admin@test.local" });
  });

  it("publishes immediately when asked, and sorts by the original posting date", async () => {
    const posted = new Date(Date.now() - 5 * 86_400_000);
    const job = await svc.createJob(payload({ originalPostedAt: posted.toISOString() }), ctx, { publish: true });
    expect(job.status).toBe("PUBLISHED");
    expect(job.publishedAt).toBeInstanceOf(Date);
    expect(job.postedAt?.getTime()).toBe(posted.getTime());
    const actions = (await db.auditLog.findMany({ where: { entityId: job.id }, orderBy: { createdAt: "asc" } })).map((l) => l.action);
    expect(actions).toEqual(["job.created", "job.published"]);
  });

  it("stores unknown information as null instead of inventing it", async () => {
    const job = await svc.createJob(
      payload({ salaryMin: undefined, salaryMax: undefined, salaryCurrency: undefined, salaryPeriod: undefined, experienceMin: undefined, experienceMax: undefined, location: undefined, city: undefined, sourceUrl: undefined, sourceSlug: undefined, originalPostedAt: undefined, expiresAt: undefined }),
      ctx,
    );
    expect(job).toMatchObject({ salaryMin: null, salaryMax: null, salaryCurrency: null, experienceMin: null, location: null, city: null, citySlug: null, sourceUrl: null, sourceId: null, originalPostedAt: null, expiresAt: null, postedAt: null });
  });

  it("refuses to publish an incomplete job and saves nothing", async () => {
    const err = await expectError(svc.createJob(payload({ description: "too short", categorySlug: undefined }), ctx, { publish: true }), "NOT_PUBLISHABLE");
    expect((err.details?.issues as { field: string }[]).map((i) => i.field)).toEqual(["description", "category"]);
    expect(await db.job.count()).toBe(0);
  });

  it("never publishes a job whose only contact is unverified", async () => {
    const unverified = payload({ applicationMethods: [{ type: "EMAIL", email: "hr@acme.example", publicContactVerified: false }] });
    await expectError(svc.createJob(unverified, ctx, { publish: true }), "NOT_PUBLISHABLE");
    // …but it can be saved as a draft, and publishes once the contact is confirmed public.
    const draft = await svc.createJob(unverified, ctx);
    expect(draft.status).toBe("DRAFT");
    await expectError(svc.publishJob(draft.id, ctx), "NOT_PUBLISHABLE");
    await svc.updateJob(draft.id, { applicationMethods: [{ type: "EMAIL", email: "hr@acme.example", publicContactVerified: true }] }, ctx);
    expect((await svc.publishJob(draft.id, ctx)).job.status).toBe("PUBLISHED");
  });

  it("rejects an unknown category and lists the valid ones", async () => {
    const err = await expectError(svc.createJob(payload({ categorySlug: "underwater-basket-weaving" }), ctx), "UNKNOWN_REFERENCE");
    expect(err.details?.validValues).toContain("frontend-development");
  });

  it("reuses one company across spelling variants", async () => {
    const a = await svc.createJob(payload({ title: "Backend Developer", sourceUrl: undefined }), ctx);
    const b = await svc.createJob(payload({ title: "QA Engineer", company: { name: "ACME Technologies" }, sourceUrl: undefined }), ctx);
    expect(b.companyId).toBe(a.companyId);
    expect(await db.company.count()).toBe(1);
  });

  it("gives jobs with the same title and company different slugs", async () => {
    const a = await svc.createJob(payload({ sourceUrl: undefined }), ctx);
    const b = await svc.createJob(payload({ sourceUrl: undefined, city: "Pune", location: "Pune, India" }), ctx);
    expect(a.slug).not.toBe(b.slug);
    expect(b.slug).toBe(`${a.slug}-2`);
  });
});

describe("duplicate detection", () => {
  it("blocks the same posting even when the URL is written differently", async () => {
    await svc.createJob(payload(), ctx);
    const again = payload({ title: "Totally Different Title", sourceUrl: "https://in.linkedin.com/jobs/view/frontend-dev-at-acme-3912345678?trk=public_jobs" });
    const err = await expectError(svc.createJob(again, ctx), "DUPLICATE_JOB");
    expect((err.details?.matches as { reasons: string[] }[])[0].reasons).toContain("SAME_SOURCE_URL");
  });

  it("blocks the same company, title and place from another source", async () => {
    await svc.createJob(payload(), ctx);
    const err = await expectError(svc.createJob(payload({ sourceUrl: "https://naukri.example.com/other", company: { name: "Acme Technologies" }, title: "frontend developer" }), ctx), "DUPLICATE_JOB");
    expect((err.details?.matches as { reasons: string[] }[])[0].reasons).toContain("SAME_COMPANY_TITLE_LOCATION");
    expect(err.details?.existingJobId).toBeTruthy();
  });

  it("treats titles that are 80% similar at the same company and place as possible duplicates", async () => {
    await svc.createJob(payload({ title: "Senior Frontend Developer React", sourceUrl: undefined }), ctx);
    const near = payload({ title: "Senior Frontend Developer React JS", sourceUrl: undefined }); // 4 of 5 words shared
    const [match] = await svc.checkDuplicate(near);
    expect(match).toMatchObject({ level: "possible", reasons: ["SIMILAR_TITLE"] });
    await expectError(svc.createJob(near, ctx), "POSSIBLE_DUPLICATE");
    expect((await svc.createJob(near, ctx, { confirmNotDuplicate: true })).id).toBeTruthy();
  });

  it("does not flag clearly different roles at the same company", async () => {
    await svc.createJob(payload({ title: "Frontend Developer", sourceUrl: undefined }), ctx);
    expect(await svc.checkDuplicate(payload({ title: "Backend Developer", sourceUrl: undefined }))).toEqual([]);
    expect(await svc.checkDuplicate(payload({ title: "Frontend Developer II", sourceUrl: undefined }))).toEqual([]);
  });

  it("allows the same title in a different city, and different titles at one company", async () => {
    await svc.createJob(payload(), ctx);
    await svc.createJob(payload({ sourceUrl: undefined, city: "Pune", location: "Pune" }), ctx);
    await svc.createJob(payload({ sourceUrl: undefined, title: "Backend Developer" }), ctx);
    expect(await db.job.count()).toBe(3);
  });

  it("flags a possible duplicate and accepts it once confirmed", async () => {
    await svc.createJob(payload({ title: "Full Stack Developer React Node", sourceUrl: undefined }), ctx);
    const near = payload({ title: "Full Stack Developer Node React", sourceUrl: undefined, city: "Bengaluru" });
    // identical tokens in another order share a fingerprint only if normalised equal; tokens differ in order => possible
    const matches = await svc.checkDuplicate(near);
    expect(matches).toHaveLength(1);
    expect(matches[0].level).toBe("possible");
    await expectError(svc.createJob(near, ctx), "POSSIBLE_DUPLICATE");
    const created = await svc.createJob(near, ctx, { confirmNotDuplicate: true });
    expect(created.id).toBeTruthy();
  });

  it("ignores archived jobs", async () => {
    const first = await svc.createJob(payload(), ctx);
    await svc.archiveJob(first.id, ctx);
    expect((await svc.createJob(payload({ sourceUrl: undefined }), ctx)).id).not.toBe(first.id);
  });
});

describe("updateJob", () => {
  it("applies a partial edit, recomputes derived fields and records what changed", async () => {
    const job = await svc.createJob(payload(), ctx);
    const updated = await svc.updateJob(job.id, { city: "Hyderabad", location: "Hyderabad, India", skills: ["Vue"], salaryMax: 2_000_000 }, ctx);
    expect(updated).toMatchObject({ city: "Hyderabad", citySlug: "hyderabad", salaryMaxAnnualInr: 2_000_000, salaryMin: 1_200_000 });
    expect(updated.skills.map((s) => s.skill.name)).toEqual(["Vue"]);
    expect(updated.searchText).toContain("vue");
    expect(updated.searchText).not.toContain("react");
    expect(updated.slug).toBe(job.slug); // URLs stay stable
    const log = await db.auditLog.findFirst({ where: { entityId: job.id, action: "job.updated" } });
    expect((log?.metadata as { changedFields: string[] }).changedFields.sort()).toEqual(["city", "location", "salaryMax", "skills"]);
  });

  it("clears optional values when set to null", async () => {
    const job = await svc.createJob(payload(), ctx);
    const updated = await svc.updateJob(job.id, { salaryMin: null, salaryMax: null, salaryCurrency: null, salaryPeriod: null, expiresAt: null }, ctx);
    expect(updated).toMatchObject({ salaryMin: null, salaryMax: null, salaryMinAnnualInr: null, salaryCurrency: null });
  });

  it("replaces application methods", async () => {
    const job = await svc.createJob(payload(), ctx);
    // Input is validated (and the phone normalised) at the boundary before it reaches the service.
    const patch = jobPatchSchema.parse({ applicationMethods: [{ type: "PHONE", phone: "+91 98765 43210", whatsappAuthorized: true, publicContactVerified: true }] });
    const updated = await svc.updateJob(job.id, patch, ctx);
    expect(updated.applicationMethods).toHaveLength(1);
    expect(updated.applicationMethods[0]).toMatchObject({ type: "PHONE", phone: "+919876543210", whatsappAuthorized: true, publicContactVerified: true });
  });

  it("will not let an edit make a live job unpublishable", async () => {
    const job = await svc.createJob(payload(), ctx, { publish: true });
    await expectError(svc.updateJob(job.id, { applicationMethods: [] }, ctx), "NOT_PUBLISHABLE");
    await expectError(svc.updateJob(job.id, { description: "short" }, ctx), "NOT_PUBLISHABLE");
    expect((await db.job.findUnique({ where: { id: job.id } }))?.description).toContain("frontend developer");
  });

  it("will not edit archived or missing jobs", async () => {
    const job = await svc.createJob(payload(), ctx);
    await svc.archiveJob(job.id, ctx);
    await expectError(svc.updateJob(job.id, { title: "New title" }, ctx), "INVALID_STATE");
    await expectError(svc.updateJob("missing", { title: "New title" }, ctx), "NOT_FOUND");
  });
});

describe("status transitions", () => {
  it("publishes, unpublishes and re-publishes, with an audit trail", async () => {
    const job = await svc.createJob(payload(), ctx);
    const pub = await svc.publishJob(job.id, ctx);
    expect(pub).toMatchObject({ changed: true, job: { status: "PUBLISHED" } });
    expect((await svc.publishJob(job.id, ctx)).changed).toBe(false); // idempotent
    expect((await svc.unpublishJob(job.id, ctx)).job.status).toBe("DRAFT");
    expect((await svc.publishJob(job.id, ctx)).job.status).toBe("PUBLISHED");
    const actions = (await db.auditLog.findMany({ where: { entityId: job.id }, orderBy: { createdAt: "asc" } })).map((l) => l.action);
    expect(actions).toEqual(["job.created", "job.published", "job.unpublished", "job.published"]);
  });

  it("expires only published jobs", async () => {
    const draft = await svc.createJob(payload(), ctx);
    await expectError(svc.expireJob(draft.id, ctx), "INVALID_STATE");
    await svc.publishJob(draft.id, ctx);
    const expired = await svc.expireJob(draft.id, ctx, "Position filled");
    expect(expired.job).toMatchObject({ status: "EXPIRED" });
    expect(expired.job.expiredAt).toBeInstanceOf(Date);
    expect((await svc.expireJob(draft.id, ctx)).changed).toBe(false);
    expect((await svc.publishJob(draft.id, ctx)).job.status).toBe("PUBLISHED"); // can be reopened
  });

  it("archives, restores as a draft, and un-features on archive", async () => {
    const job = await svc.createJob(payload({ isFeatured: true }), ctx, { publish: true });
    const archived = (await svc.archiveJob(job.id, ctx)).job;
    expect(archived).toMatchObject({ status: "ARCHIVED", isFeatured: false });
    await expectError(svc.publishJob(job.id, ctx), "INVALID_STATE");
    expect((await svc.restoreJob(job.id, ctx)).job.status).toBe("DRAFT");
    await expectError(svc.restoreJob(job.id, ctx), "INVALID_STATE");
  });

  it("toggles featured", async () => {
    const job = await svc.createJob(payload(), ctx);
    expect((await svc.setFeatured(job.id, true, ctx)).job.isFeatured).toBe(true);
    expect((await svc.setFeatured(job.id, true, ctx)).changed).toBe(false);
  });

  it("refuses to publish after the deadline has passed", async () => {
    const job = await svc.createJob(payload(), ctx);
    await db.job.update({ where: { id: job.id }, data: { expiresAt: new Date(Date.now() - 1000) } });
    const err = await expectError(svc.publishJob(job.id, ctx), "NOT_PUBLISHABLE");
    expect(JSON.stringify(err.details)).toContain("deadline");
  });

  it("deletes a job permanently and records it", async () => {
    const job = await svc.createJob(payload(), ctx);
    await svc.deleteJob(job.id, ctx);
    expect(await db.job.count()).toBe(0);
    expect(await db.jobApplicationMethod.count()).toBe(0);
    expect((await db.auditLog.findFirst({ where: { entityId: job.id, action: "job.deleted" } }))?.summary).toContain("Frontend Developer");
    await expectError(svc.deleteJob(job.id, ctx), "NOT_FOUND");
  });
});

describe("expireOverdueJobs", () => {
  it("expires published jobs whose deadline has passed, and only those", async () => {
    const overdue = await svc.createJob(payload({ title: "Overdue", sourceUrl: undefined, expiresAt: new Date(Date.now() + 86_400_000).toISOString() }), ctx, { publish: true });
    const fine = await svc.createJob(payload({ title: "Still open", sourceUrl: undefined, expiresAt: new Date(Date.now() + 5 * 86_400_000).toISOString() }), ctx, { publish: true });
    const noDeadline = await svc.createJob(payload({ title: "No deadline", sourceUrl: undefined }), ctx, { publish: true });
    await db.job.update({ where: { id: overdue.id }, data: { expiresAt: new Date(Date.now() - 60_000) } });

    const changed = await svc.expireOverdueJobs();
    expect(changed.map((j) => j.id)).toEqual([overdue.id]);
    const statuses = Object.fromEntries((await db.job.findMany()).map((j) => [j.id, j.status]));
    expect(statuses).toMatchObject({ [overdue.id]: "EXPIRED", [fine.id]: "PUBLISHED", [noDeadline.id]: "PUBLISHED" });
    expect((await db.auditLog.findFirst({ where: { entityId: overdue.id, action: "job.expired" } }))?.actorType).toBe("SYSTEM");
    expect(await svc.expireOverdueJobs()).toHaveLength(0);
  });
});

describe("bulkCreateJobs", () => {
  it("creates what it can and reports each failure, including duplicates inside the batch", async () => {
    const results = await svc.bulkCreateJobs(
      [
        { payload: payload({ title: "Role A", sourceUrl: undefined }), publish: true },
        { payload: payload({ title: "Role B", sourceUrl: undefined, categorySlug: "nope" }) },
        { payload: payload({ title: "Role A", sourceUrl: undefined }) }, // same as the first
        { payload: payload({ title: "Role C", sourceUrl: undefined }) },
      ],
      ctx,
    );
    expect(results.map((r) => (r.status === "created" ? "created" : r.error.code))).toEqual(["created", "UNKNOWN_REFERENCE", "DUPLICATE_JOB", "created"]);
    expect(await db.job.count()).toBe(2);
  });
});
