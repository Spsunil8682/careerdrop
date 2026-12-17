import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import * as jobs from "@/services/job.service";
import { announceJob, sendTelegramTest, telegramConfig } from "@/services/telegram.service";
import { admin, payload, resetDatabase } from "../helpers/db";

const TOKEN = "123456789:AAH-test-token-that-must-never-leak_xyz";
const ctx = { actor: admin };
let fetchMock: ReturnType<typeof vi.fn>;

const telegramOk = (id = 42) => new Response(JSON.stringify({ ok: true, result: { message_id: id } }), { status: 200 });
const telegramError = (status: number, description: string) => new Response(JSON.stringify({ ok: false, description }), { status });
const sent = () => fetchMock.mock.calls.map(([url, init]) => ({ url: String(url), body: JSON.parse(String((init as RequestInit).body)) }));
const auditCount = (action: string) => db.auditLog.count({ where: { action } });

beforeEach(async () => {
  await resetDatabase();
  fetchMock = vi.fn(async () => telegramOk());
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("TELEGRAM_BOT_TOKEN", TOKEN);
  vi.stubEnv("TELEGRAM_CHAT_ID", "@careerdrop_test");
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("posting a published job to Telegram", () => {
  it("posts once, to the configured channel, with a link to the job page", async () => {
    const job = await jobs.createJob(payload({ title: "Frontend Developer" }), ctx, { publish: true });
    const calls = sent();
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe(`https://api.telegram.org/bot${TOKEN}/sendMessage`);
    expect(calls[0].body).toMatchObject({ chat_id: "@careerdrop_test", parse_mode: "HTML" });
    expect(calls[0].body.text).toContain("<b>Frontend Developer</b>");
    expect(calls[0].body.text).toContain(`https://careerdrop.test/jobs/${job.slug}`);
    expect(calls[0].body.reply_markup.inline_keyboard[0][0].url).toBe(`https://careerdrop.test/jobs/${job.slug}`);
    expect(await auditCount("telegram.posted")).toBe(1);
  });

  it("never posts drafts, and posts when a draft is later published", async () => {
    const draft = await jobs.createJob(payload(), ctx);
    expect(fetchMock).not.toHaveBeenCalled();
    await jobs.publishJob(draft.id, ctx);
    expect(sent()).toHaveLength(1);
  });

  it("posts when a draft is published through the edit form", async () => {
    const draft = await jobs.createJob(payload(), ctx);
    await jobs.updateJob(draft.id, { title: "Frontend Developer II" }, ctx, { publish: true });
    expect(sent()).toHaveLength(1);
    expect(sent()[0].body.text).toContain("Frontend Developer II");
  });

  it("does not repeat a post when a job is unpublished and published again, unless forced", async () => {
    const job = await jobs.createJob(payload(), ctx, { publish: true });
    await jobs.unpublishJob(job.id, ctx);
    await jobs.publishJob(job.id, ctx);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const row = (await db.job.findUniqueOrThrow({ where: { id: job.id }, include: { company: true, category: true, source: true, skills: { include: { skill: true } }, applicationMethods: true } })) as never;
    expect(await announceJob(row, ctx, { force: true })).toMatchObject({ status: "posted" });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("never includes recruiter contact details", async () => {
    await jobs.createJob(
      payload({ applicationMethods: [{ type: "EMAIL", email: "hr@acme.example", publicContactVerified: true }, { type: "PHONE", phone: "+919876543210", publicContactVerified: true }] }),
      ctx,
      { publish: true },
    );
    const text = JSON.stringify(sent()[0].body);
    expect(text).not.toContain("hr@acme.example");
    expect(text).not.toContain("9876543210");
  });

  it("skips demo jobs", async () => {
    const job = await jobs.createJob(payload(), ctx);
    await db.job.update({ where: { id: job.id }, data: { isDemo: true } });
    await jobs.publishJob(job.id, ctx);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("skips when the site URL is localhost, so a dev machine can't post broken links", async () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "http://localhost:3000");
    await jobs.createJob(payload(), ctx, { publish: true });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("does nothing when Telegram isn't configured", async () => {
    vi.stubEnv("TELEGRAM_BOT_TOKEN", "");
    await jobs.createJob(payload(), ctx, { publish: true });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(telegramConfig()).toBeNull();
  });

  it("ignores a malformed channel id", async () => {
    vi.stubEnv("TELEGRAM_CHAT_ID", "not a channel!");
    expect(telegramConfig()).toBeNull();
  });
});

describe("when Telegram fails", () => {
  it("still publishes the job and records a readable reason", async () => {
    fetchMock.mockResolvedValue(telegramError(403, "Forbidden: bot is not a member of the channel chat"));
    const job = await jobs.createJob(payload(), ctx, { publish: true });
    expect((await db.job.findUniqueOrThrow({ where: { id: job.id } })).status).toBe("PUBLISHED");
    const failed = await db.auditLog.findFirstOrThrow({ where: { action: "telegram.failed" } });
    expect(failed.summary).toMatch(/administrator/i);
    expect(await auditCount("telegram.posted")).toBe(0);
  });

  it("survives a network error without leaking the bot token anywhere", async () => {
    fetchMock.mockRejectedValue(new TypeError(`fetch failed: https://api.telegram.org/bot${TOKEN}/sendMessage`));
    const job = await jobs.createJob(payload(), ctx, { publish: true });
    expect((await db.job.findUniqueOrThrow({ where: { id: job.id } })).status).toBe("PUBLISHED");
    const rows = JSON.stringify(await db.auditLog.findMany());
    expect(rows).not.toContain(TOKEN);
    expect(rows).not.toContain("AAH-test-token");
  });

  it("explains a rejected token and a missing channel", async () => {
    fetchMock.mockResolvedValueOnce(telegramError(401, "Unauthorized"));
    expect(await sendTelegramTest()).toEqual({ ok: false, error: expect.stringMatching(/bot token/i) });
    fetchMock.mockResolvedValueOnce(telegramError(400, "Bad Request: chat not found"));
    expect(await sendTelegramTest()).toEqual({ ok: false, error: expect.stringMatching(/channel not found/i) });
  });

  it("a failed post can be retried and then succeeds", async () => {
    fetchMock.mockResolvedValueOnce(telegramError(429, "Too Many Requests: retry after 5"));
    const job = await jobs.createJob(payload(), ctx, { publish: true });
    expect(await auditCount("telegram.failed")).toBe(1);
    const row = (await db.job.findUniqueOrThrow({ where: { id: job.id }, include: { company: true, category: true, source: true, skills: { include: { skill: true } }, applicationMethods: true } })) as never;
    expect(await announceJob(row, ctx)).toMatchObject({ status: "posted" }); // a failure doesn't count as "already posted"
  });
});
