import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { rateLimit } from "@/lib/ratelimit";
import { getDashboard, parseRange } from "@/services/analytics.service";
import * as catalog from "@/services/catalog.service";
import * as svc from "@/services/job.service";
import { resolveReport, slugFromJobRef, submitReport, submitReportForRef } from "@/services/report.service";
import { trackApplicationClick, trackCommunityClick, trackJobView } from "@/services/tracking.service";
import { communitySettingsSchema } from "@/validators/admin";
import { admin, payload, resetDatabase } from "../helpers/db";

const BROWSER = "Mozilla/5.0 (Macintosh) AppleWebKit/537.36 Chrome/120 Safari/537.36";
const ctx = { actor: admin };

beforeEach(async () => {
  await resetDatabase();
  await db.admin.create({ data: { id: admin.id!, email: "admin@test.local", passwordHash: "x" } });
});

async function publishedJob(over: Record<string, unknown> = {}) {
  const job = await svc.createJob(payload(over), ctx, { publish: true });
  return job;
}

describe("job views", () => {
  it("counts views of live jobs only and ignores bots", async () => {
    const live = await publishedJob();
    const draft = await svc.createJob(payload({ title: "Draft Role", sourceUrl: null }), ctx);
    expect(await trackJobView(live.id, "https://www.google.com/search?q=x", BROWSER)).toBe(true);
    expect(await trackJobView(live.id, null, "Googlebot/2.1")).toBe(false);
    expect(await trackJobView(live.id, null, null)).toBe(false);
    expect(await trackJobView(draft.id, null, BROWSER)).toBe(false);
    expect(await trackJobView("does-not-exist", null, BROWSER)).toBe(false);
    const views = await db.jobView.findMany();
    expect(views).toHaveLength(1);
    expect(views[0]).toMatchObject({ jobId: live.id, referrerHost: "google.com" });
  });

  it("stores no personal data on a view", async () => {
    const live = await publishedJob();
    await trackJobView(live.id, "https://l.example.com/path?token=secret", BROWSER);
    const row = (await db.jobView.findFirst())!;
    expect(Object.keys(row).sort()).toEqual(["createdAt", "id", "jobId", "referrerHost"]);
    expect(JSON.stringify(row)).not.toContain("secret");
  });
});

describe("application clicks", () => {
  it("records clicks on public methods and refuses unverified contacts", async () => {
    const live = await publishedJob({
      applicationMethods: [
        { type: "EXTERNAL_LINK", url: "https://careers.acme.example/apply" },
        { type: "EMAIL", email: "hr@acme.example", publicContactVerified: false },
      ],
    });
    const [link, email] = [live.applicationMethods.find((m) => m.type === "EXTERNAL_LINK")!, live.applicationMethods.find((m) => m.type === "EMAIL")!];
    expect(await trackApplicationClick(link.id, BROWSER)).toMatchObject({ url: "https://careers.acme.example/apply" });
    expect(await trackApplicationClick(email.id, BROWSER)).toBeNull();
    expect(await trackApplicationClick(link.id, "curl/8.0")).not.toBeNull(); // still resolves for redirect
    expect(await db.applicationClick.count()).toBe(1); // but the bot click isn't counted
  });

  it("does not resolve methods of unpublished jobs", async () => {
    const live = await publishedJob();
    await svc.unpublishJob(live.id, ctx);
    expect(await trackApplicationClick(live.applicationMethods[0]!.id, BROWSER)).toBeNull();
  });
});

describe("community", () => {
  it("only accepts real channel links for each platform", () => {
    expect(communitySettingsSchema.safeParse({ whatsappChannelUrl: "https://whatsapp.com/channel/abc", telegramChannelUrl: "https://t.me/careerdrop" }).success).toBe(true);
    expect(communitySettingsSchema.safeParse({ whatsappChannelUrl: "https://evil.example/whatsapp.com" }).success).toBe(false);
    expect(communitySettingsSchema.safeParse({ telegramChannelUrl: "javascript:alert(1)" }).success).toBe(false);
    expect(communitySettingsSchema.safeParse({ whatsappChannelUrl: "https://t.me/wrong-platform" }).success).toBe(false);
  });

  it("saves links, records channel clicks with a safe placement, and ignores bots", async () => {
    await catalog.saveCommunitySettings({ whatsappChannelUrl: "https://whatsapp.com/channel/abc", telegramChannelUrl: null, contactEmail: null }, admin);
    expect(await trackCommunityClick("WHATSAPP", "home", BROWSER)).toBe(true);
    expect(await trackCommunityClick("WHATSAPP", "<script>", BROWSER)).toBe(true);
    expect(await trackCommunityClick("TELEGRAM", "footer", "bot")).toBe(true);
    expect(await trackCommunityClick("SIGNAL", "home", BROWSER)).toBe(false);
    const clicks = await db.communityClick.findMany({ orderBy: { createdAt: "asc" } });
    expect(clicks.map((c) => [c.channel, c.placement])).toEqual([["WHATSAPP", "home"], ["WHATSAPP", "other"]]);
    expect(await db.platformSettings.findUnique({ where: { id: "default" } })).toMatchObject({ whatsappChannelUrl: "https://whatsapp.com/channel/abc", telegramChannelUrl: null });
  });
});

describe("reports", () => {
  it("parses job links and slugs", () => {
    expect(slugFromJobRef("https://careerdrop.test/jobs/react-dev-acme")).toBe("react-dev-acme");
    expect(slugFromJobRef("https://careerdrop.test/jobs/react-dev-acme/")).toBe("react-dev-acme");
    expect(slugFromJobRef("react-dev-acme")).toBe("react-dev-acme");
    expect(slugFromJobRef("/jobs/react-dev-acme")).toBe("react-dev-acme");
    expect(slugFromJobRef("https://evil.example/not-a-job")).toBeNull(); // only /jobs/<slug> links count
    expect(slugFromJobRef("")).toBeNull();
    expect(slugFromJobRef("../../etc/passwd")).toBeNull();
  });

  it("files a report by link and refuses unknown or draft jobs", async () => {
    const live = await publishedJob();
    await submitReportForRef(`https://careerdrop.test/jobs/${live.slug}`, { reason: "EXPIRED", details: "Closed on LinkedIn" });
    expect(await db.jobReport.findFirst()).toMatchObject({ jobId: live.id, reason: "EXPIRED", status: "OPEN" });
    await expect(submitReportForRef("https://careerdrop.test/jobs/nope", { reason: "OTHER" })).rejects.toMatchObject({ code: "NOT_FOUND" });
    const draft = await svc.createJob(payload({ title: "Hidden Draft", sourceUrl: null }), ctx);
    await expect(submitReportForRef(draft.slug, { reason: "OTHER" })).rejects.toBeInstanceOf(AppError);
  });

  it("silently caps floods of reports on one job", async () => {
    const live = await publishedJob();
    for (let i = 0; i < 12; i++) await submitReport({ jobId: live.id, reason: "SUSPICIOUS" });
    expect(await db.jobReport.count()).toBe(10);
  });

  it("resolving with 'expire job' takes the job down and is audited", async () => {
    const live = await publishedJob();
    await submitReport({ jobId: live.id, reason: "EXPIRED" });
    const report = (await db.jobReport.findFirst())!;
    await resolveReport(report.id, "RESOLVED", admin, { expireJob: true, note: "Confirmed closed" });
    expect((await db.job.findUnique({ where: { id: live.id } }))!.status).toBe("EXPIRED");
    expect(await db.jobReport.findUnique({ where: { id: report.id } })).toMatchObject({ status: "RESOLVED", resolutionNote: "Confirmed closed" });
    expect(await db.auditLog.count({ where: { action: "report.resolved" } })).toBe(1);
  });
});

describe("rate limiter", () => {
  it("counts per key and window, and windows reset", async () => {
    const t0 = Date.UTC(2026, 11, 15, 10, 0, 5);
    const results = [];
    for (let i = 0; i < 4; i++) results.push((await rateLimit({ key: "k", limit: 3, windowSeconds: 60, now: t0 })).allowed);
    expect(results).toEqual([true, true, true, false]);
    expect((await rateLimit({ key: "other", limit: 3, windowSeconds: 60, now: t0 })).allowed).toBe(true);
    expect((await rateLimit({ key: "k", limit: 3, windowSeconds: 60, now: t0 + 60_000 })).allowed).toBe(true);
  });
});

describe("analytics dashboard", () => {
  it("aggregates views, clicks, categories and publishing for a date range", async () => {
    const a = await publishedJob();
    const b = await publishedJob({ title: "Platform Engineer", sourceUrl: null, categorySlug: "backend-development" });
    for (let i = 0; i < 3; i++) await trackJobView(a.id, null, BROWSER);
    await trackJobView(b.id, null, BROWSER);
    await trackApplicationClick(a.applicationMethods[0]!.id, BROWSER);
    await trackCommunityClick("WHATSAPP", "home", BROWSER);
    await trackCommunityClick("TELEGRAM", "home", BROWSER);
    await svc.createJob(payload({ title: "Just A Draft", sourceUrl: null }), ctx);

    const range = parseRange({ range: "7d" });
    const d = await getDashboard(range);
    expect(d.jobs).toMatchObject({ total: 3, active: 2, draft: 1, expired: 0 });
    expect(d.totals).toEqual({ views: 4, applications: 1, whatsapp: 1, telegram: 1 });
    expect(d.topJobs[0]).toMatchObject({ id: a.id, views: 3 });
    expect(d.categories.map((c) => c.name)).toEqual(expect.arrayContaining(["Frontend Development", "Backend Development"]));
    expect(d.series.views).toHaveLength(7);
    expect(d.series.views.reduce((n, x) => n + x.count, 0)).toBe(4);
    expect(d.series.published.reduce((n, x) => n + x.count, 0)).toBe(2);
    expect(d.series.community.reduce((n, x) => n + x.whatsapp + x.telegram, 0)).toBe(2);
  });

  it("excludes activity outside the chosen range", async () => {
    const a = await publishedJob();
    await trackJobView(a.id, null, BROWSER);
    await db.jobView.updateMany({ data: { createdAt: new Date(Date.now() - 40 * 86_400_000) } });
    expect((await getDashboard(parseRange({ range: "7d" }))).totals.views).toBe(0);
    expect((await getDashboard(parseRange({ range: "90d" }))).totals.views).toBe(1);
  });
});
