import { beforeEach, expect, it, vi, afterEach } from "vitest";
import { trackEvent } from "@/services/events";
import { eventReport } from "@/repositories/event-report";
import { parseRange } from "@/services/analytics.service";
import { createJob } from "@/services/job.service";
import { db } from "@/lib/db";
import { POST } from "@/app/api/track/route";
import { admin, payload, resetDatabase } from "../helpers/db";
import type { TrackingEvent } from "@/validators/events";

const cookie = "cd_consent=site; cd_visitor=5c77c824-a0b6-43b2-9dbc-f229a893adf5; cd_session=1780000000";
const headers = (extra: Record<string, string> = {}) =>
  new Headers({
    "user-agent": "Mozilla/5.0 Chrome/120 Safari",
    cookie,
    origin: "https://careerdrop.test",
    "content-type": "application/json",
    ...extra,
  });
const post = (event: unknown, h = headers()) =>
  POST(
    new Request("https://careerdrop.test/api/track", {
      method: "POST",
      headers: h,
      body: JSON.stringify(event),
    }),
  );
beforeEach(async () => {
  await resetDatabase();
  await db.admin.create({ data: { id: admin.id!, email: "admin@test.local", passwordHash: "x" } });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});
it("reports all event types and ranks job and campaign activity", async () => {
  const job = await createJob(
    payload({
      applicationMethods: [
        { type: "EXTERNAL_LINK", url: "https://example.com/apply" },
        { type: "EMAIL", email: "hr@example.com", publicContactVerified: true },
      ],
    }),
    { actor: admin },
    { publish: true },
  );
  const interview = await db.interview.create({
    data: {
      companyName: "Example",
      role: "Developer",
      anonymous: true,
      total: 2,
      rounds: [],
      status: "APPROVED",
    },
  });
  const jobId = job.id,
    interviewId = interview.id;
  const events: TrackingEvent[] = [
    { kind: "page_view", page: "jobs", source: "newsletter", medium: "email", campaign: "winter" },
    { kind: "job_view", jobId },
    { kind: "bookmark", jobId },
    { kind: "unbookmark", jobId },
    { kind: "job_share", jobId },
    {
      kind: "hr_contact",
      methodId: job.applicationMethods.find((m) => m.type === "EMAIL")!.id,
      action: "email",
    },
    { kind: "apply_click", methodId: job.applicationMethods.find((m) => m.type === "EXTERNAL_LINK")!.id },
    { kind: "job_search" },
    { kind: "filter", filter: "salary" },
    { kind: "telegram_click", placement: "home" },
    { kind: "whatsapp_click", placement: "jobs" },
    { kind: "interview_submit", interviewId },
    { kind: "interview_view", interviewId },
    { kind: "interview_like", interviewId },
    { kind: "interview_share", interviewId },
    { kind: "interview_comment", interviewId },
    { kind: "interview_reply", interviewId },
  ];
  for (const event of events) expect(await trackEvent(headers(), event), event.kind).toBe("saved");
  const mobile = headers({ "user-agent": "Mozilla/5.0 iPhone Mobile" });
  const user = { id: "non-admin-test", isAdmin: false };
  await trackEvent(mobile, { kind: "registration" }, user);
  await trackEvent(mobile, { kind: "job_view", jobId }, user);
  await trackEvent(headers({ cookie: cookie.replace("1780000000", "1780004000") }), {
    kind: "page_view",
    page: "home",
  });
  for (const interval of ["day", "week", "month"] as const) {
    const report = await eventReport(parseRange({ range: "7d" }), interval);
    expect(report.traffic).toEqual({ Visits: 3, Visitors: 2 });
    expect(report.series.reduce((n, d) => n + d.count, 0)).toBe(events.length + 3);
    expect(report.series.at(-1)).toMatchObject({ visitors: 2, views: 2, clicks: 1 });
    expect(report.conversion).toBe(50);
    for (const event of events)
      expect(report.events[event.kind]).toBe(["job_view", "page_view"].includes(event.kind) ? 2 : 1);
    expect(report.events.registration).toBe(1);
    const groups = report.groups;
    expect(groups.views[0]).toMatchObject({ value: 2, label: expect.stringContaining(job.title) });
    expect(groups.clicks[0].value).toBe(1);
    expect(groups.company[0].label).toContain("Acme");
    expect(groups.category[0].label).toContain("Frontend");
    expect(groups.skill).toContainEqual({ label: "React", value: 2 });
    expect(groups.location[0]).toEqual({ label: "Bengaluru", value: 2 });
    expect(groups.filters[0].label).toBe("salary");
    expect(groups.contacts[0].label).toBe("email");
    expect(groups.device).toContainEqual({ label: "Desktop", value: 2 });
    expect(groups.device).toContainEqual({ label: "Mobile", value: 1 });
    expect(groups.source).toContainEqual({ label: "newsletter / email", value: 1 });
    expect(groups.campaign).toEqual([{ label: "winter", value: 1 }]);
  }
  const empty = await eventReport(parseRange({ from: "2020-01-01", to: "2020-01-02" }), "day");
  expect(empty.series).toHaveLength(2);
  expect(empty.traffic.Visits).toBe(0);
  expect(empty.conversion).toBeNull();
  expect(await db.applicationClick.count()).toBe(2);
  expect(await db.communityClick.count()).toBe(2);
  expect(await db.jobView.count()).toBe(2);
});
it("excludes admin, opt-outs, bots, prefetch and forged or malformed beacons", async () => {
  const event = { kind: "job_search" } as const;
  const excluded: Record<string, string>[] = [
    { cookie: "" },
    { cookie: cookie.replace("site", "off") },
    { cookie: cookie + "; __Secure-authjs.session-token=x" },
    { dnt: "1" },
    { "sec-gpc": "1" },
    { "user-agent": "Googlebot" },
    { "sec-purpose": "prefetch" },
  ];
  for (const extra of excluded) {
    expect(await trackEvent(headers(extra), event)).toBe("ignored");
  }
  expect(await trackEvent(headers(), event, { id: "admin", isAdmin: true })).toBe("ignored");
  expect((await post(event, headers({ origin: "https://elsewhere.example" }))).status).toBe(403);
  expect((await post({ ...event, text: "a".repeat(2048) })).status).toBe(413);
  for (const data of [
    { kind: "apply_click" },
    { kind: "registration" },
    { kind: "interview_like" },
    { kind: "job_search", q: "private" },
    { kind: "page_view", page: "jobs", campaign: "a@example.com" },
  ])
    expect((await post(data)).status).toBe(400);
  await post({ kind: "job_view", jobId: "missing" });
  expect(await db.analyticsEvent.count()).toBe(0);
});
it("deduplicates concurrent requests and forwards only opted-in, limited GA4 data", async () => {
  const send = vi.fn(async () => new Response(null, { status: 204 }));
  vi.stubGlobal("fetch", send);
  vi.stubEnv("GA4_MEASUREMENT_ID", "G-TEST");
  vi.stubEnv("GA4_API_SECRET", "mock");
  await post({ kind: "job_search" });
  expect(send).not.toHaveBeenCalled();
  const h = headers({ cookie: cookie.replace("site", "all") });
  const calls = await Promise.all([1, 2].map(() => post({ kind: "filter", filter: "city" }, h)));
  expect(calls[0].status).toBe(204);
  expect(await db.analyticsEvent.count()).toBe(2);
  expect(send).toHaveBeenCalledTimes(1);
  expect(JSON.stringify(send.mock.calls)).not.toContain("5c77c824");
});

it("rate limits public beacons without writing another event", async () => {
  const { clientKey } = await import("@/lib/ratelimit");
  const h = headers();
  const start = Math.floor(Date.now() / 60000) * 60000;
  await db.rateLimitBucket.createMany({
    data: [start, start + 60000].map((ms) => ({
      key: "events:" + clientKey(h, new Date(ms)),
      windowStart: new Date(ms),
      count: 120,
    })),
  });
  expect((await post({ kind: "job_search" }, h)).status).toBe(429);
  expect(await db.analyticsEvent.count()).toBe(0);
});
