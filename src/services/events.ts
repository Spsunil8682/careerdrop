import "server-only";
import { createHmac } from "node:crypto";
import { after } from "next/server";
import { db } from "@/lib/db";
import { clientKey, rateLimit } from "@/lib/ratelimit";
import { COMMUNITY_PLACEMENTS, isBot } from "./tracking.service";
import type { TrackingEvent } from "@/validators/events";

function digest(value: string) {
  return createHmac("sha256", process.env.AUTH_SECRET!).update(value).digest("hex");
}
type Visitor = { id: string; isAdmin: boolean };
function context(h: Headers, account?: Visitor) {
  const cookie = h.get("cookie") ?? "";
  const ua = h.get("user-agent");
  if (
    !process.env.AUTH_SECRET ||
    account?.isAdmin ||
    isBot(ua) ||
    h.get("dnt") === "1" ||
    h.get("sec-gpc") === "1" ||
    /(?:^|;\s*)(?:__Secure-)?authjs\.session-token(?:\.\d+)?=/.test(cookie) ||
    /prefetch|prerender/i.test(
      [h.get("purpose"), h.get("sec-purpose"), h.get("next-router-prefetch") ? "prefetch" : ""].join(" "),
    )
  )
    return;
  const consent = cookie.match(/(?:^|;\s*)cd_consent=(site|all)(?:;|$)/)?.[1];
  const token = cookie.match(/(?:^|;\s*)cd_visitor=([a-f0-9-]{36})(?:;|$)/)?.[1];
  const start = cookie.match(/(?:^|;\s*)cd_session=(\d{10})(?:;|$)/)?.[1];
  if (!consent || !token) return;
  const sessionStart = start ?? String(Math.floor(Date.now() / 1000));
  const visitor = digest(account ? "account:" + account.id : "browser:" + token);
  return {
    visitor,
    session: digest(visitor + ":" + sessionStart),
    start: sessionStart,
    consent,
    device: /mobile|android|iphone|ipad/i.test(ua!) ? "Mobile" : "Desktop",
  };
}

// Use only the validated event name and coarse dimensions. Never forward request headers or an account ID.
async function forward(kind: string, visitor: string, start: string, device: string, detail: string | null) {
  const measurement = process.env.GA4_MEASUREMENT_ID,
    secret = process.env.GA4_API_SECRET;
  if (!measurement || !secret) return;
  const params = new URLSearchParams({ measurement_id: measurement, api_secret: secret });
  await fetch("https://www.google-analytics.com/mp/collect?" + params, {
    method: "POST",
    headers: { "content-type": "application/json" },
    redirect: "error",
    signal: AbortSignal.timeout(2500),
    body: JSON.stringify({
      client_id: digest("ga:" + visitor).slice(0, 32),
      consent: { ad_user_data: "DENIED", ad_personalization: "DENIED" },
      events: [
        {
          name: kind === "registration" ? "sign_up" : kind,
          params: {
            session_id: Number(start),
            device_group: device,
            ...(detail ? { event_detail: detail } : {}),
          },
        },
      ],
    }),
  }).catch(() => undefined);
}

export async function trackEvent(h: Headers, event: TrackingEvent, account?: Visitor) {
  const ctx = context(h, account);
  if (!ctx) return "ignored";
  const { visitor, session, device } = ctx;
  const limit = await rateLimit({ key: "events:" + clientKey(h), limit: 120, windowSeconds: 60 });
  if (!limit.allowed) return "limited";
  const { kind } = event;
  const method =
    "methodId" in event
      ? await db.jobApplicationMethod.findFirst({
          where: { id: event.methodId, publicContactVerified: true, job: { status: "PUBLISHED" } },
          select: { id: true, type: true, jobId: true, whatsappAuthorized: true },
        })
      : null;
  if ("methodId" in event) {
    if (!method || (kind === "apply_click") !== (method.type === "EXTERNAL_LINK")) return "ignored";
    if (
      event.kind === "hr_contact" &&
      ((event.action === "email" && method.type !== "EMAIL") ||
        (event.action === "whatsapp" && (!method.whatsappAuthorized || method.type !== "PHONE")))
    )
      return "ignored";
  }
  const jobId = "jobId" in event ? event.jobId : (method?.jobId ?? null);
  if (
    jobId &&
    !method &&
    !(await db.job.findFirst({ where: { id: jobId, status: "PUBLISHED" }, select: { id: true } }))
  )
    return "ignored";
  const interviewId = "interviewId" in event ? event.interviewId : null;
  if (
    interviewId &&
    (kind === "interview_view" || kind === "interview_share") &&
    !(await db.interview.findFirst({ where: { id: interviewId, status: "APPROVED" }, select: { id: true } }))
  )
    return "ignored";
  const page = event.kind === "page_view" ? event : null;
  const detail =
    page?.page ??
    ("filter" in event
      ? event.filter
      : "action" in event
        ? event.action
        : "placement" in event
          ? (COMMUNITY_PLACEMENTS.find((p) => p === event.placement) ?? "other")
          : null);
  const source = page?.source ?? page?.referrer ?? null;
  const bucket =
    kind === "registration" || kind === "interview_like" || kind === "interview_submit"
      ? 0
      : Math.floor(Date.now() / (method ? 10000 : 2000));
  const dedupe = digest(
    JSON.stringify([
      visitor,
      kind,
      jobId,
      method?.id,
      interviewId,
      detail,
      "recordId" in event ? event.recordId : null,
      bucket,
    ]),
  );
  const saved = await db.$transaction(async (tx) => {
    const inserted = await tx.analyticsEvent.createMany({
      data: [
        {
          kind,
          dedupe,
          visitor,
          session,
          device,
          jobId,
          interviewId,
          detail,
          source,
          medium: page?.medium,
          campaign: page?.campaign,
        },
      ],
      skipDuplicates: true,
    });
    if (!inserted.count) return false;
    // Keep the existing overview consistent with accepted events.
    if (kind === "job_view" && jobId) await tx.jobView.create({ data: { jobId, referrerHost: null } });
    if (method)
      await tx.applicationClick.create({
        data: { jobId: method.jobId, methodId: method.id, methodType: method.type },
      });
    if (kind === "telegram_click" || kind === "whatsapp_click")
      await tx.communityClick.create({
        data: { channel: kind === "telegram_click" ? "TELEGRAM" : "WHATSAPP", placement: detail! },
      });
    return true;
  });
  if (!saved) return "duplicate";
  if (ctx.consent === "all") await forward(kind, visitor, ctx.start, device, detail);
  return "saved";
}

export function trackAfterResponse(h: Headers, event: TrackingEvent, account?: Visitor) {
  if (!context(h, account)) return;
  try {
    after(async () => {
      try {
        await trackEvent(h, event, account);
      } catch {
        console.warn("Analytics event could not be recorded");
      }
    });
  } catch {
    console.warn("Analytics scheduling unavailable");
  }
}
