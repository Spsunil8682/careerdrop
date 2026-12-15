import { siteUrl } from "@/config/site";
import { COMMUNITY_CHANNELS, type CommunityChannel } from "@/config/options";
import { db } from "@/lib/db";
import { hostOf } from "@/lib/url";
import * as analytics from "@/repositories/analytics.repository";

export const COMMUNITY_PLACEMENTS = ["nav", "home", "jobs", "job_detail", "footer", "mobile_bar", "category", "other"] as const;

const BOT = /bot|crawl|spider|slurp|facebookexternalhit|preview|headless|lighthouse|pingdom|uptime|monitor|curl|wget|python-requests|go-http/i;
export const isBot = (userAgent: string | null | undefined) => !userAgent || BOT.test(userAgent);

const isLive = { status: "PUBLISHED" as const };

/** Counts a page view of a live job. Bots and our own pages are ignored. No personal data is stored. */
export async function trackJobView(jobId: string, referrer: string | null, userAgent: string | null): Promise<boolean> {
  if (isBot(userAgent)) return false;
  const job = await db.job.findFirst({ where: { id: jobId, ...isLive }, select: { id: true } });
  if (!job) return false;
  const host = hostOf(referrer);
  const own = hostOf(siteUrl());
  await analytics.recordView(job.id, host && host !== own ? host : null);
  return true;
}

/** Finds the apply method (and records the click) so the caller can redirect or show the contact. */
export async function trackApplicationClick(methodId: string, userAgent: string | null) {
  const method = await db.jobApplicationMethod.findFirst({
    where: { id: methodId, publicContactVerified: true, job: { ...isLive } },
    select: { id: true, jobId: true, type: true, url: true },
  });
  if (!method) return null;
  if (!isBot(userAgent)) await analytics.recordApplicationClick(method.jobId, method.id, method.type);
  return method;
}

export async function trackCommunityClick(channel: string, placement: string | null, userAgent: string | null) {
  if (!(COMMUNITY_CHANNELS as readonly string[]).includes(channel)) return false;
  if (isBot(userAgent)) return true;
  const safePlacement = (COMMUNITY_PLACEMENTS as readonly string[]).includes(placement ?? "") ? placement! : "other";
  await analytics.recordCommunityClick(channel as CommunityChannel, safePlacement);
  return true;
}
