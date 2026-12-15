import { db } from "@/lib/db";
import { SITE } from "@/config/site";
import type { CommunityChannel, ApplicationMethodType } from "@/config/options";

export interface Range {
  from: Date;
  to: Date; // exclusive
}

const TZ = SITE.timeZone;

export interface DayCount {
  day: string; // YYYY-MM-DD in SITE.timeZone
  count: number;
}

/* ── Event writes. No personal data is stored. ── */

export const recordView = (jobId: string, referrerHost: string | null) =>
  db.jobView.create({ data: { jobId, referrerHost } });

export const recordApplicationClick = (jobId: string, methodId: string | null, methodType: ApplicationMethodType) =>
  db.applicationClick.create({ data: { jobId, methodId, methodType } });

export const recordCommunityClick = (channel: CommunityChannel, placement: string) =>
  db.communityClick.create({ data: { channel, placement } });

/* ── Aggregates ── */

export function dailyViews({ from, to }: Range) {
  return db.$queryRaw<DayCount[]>`
    SELECT to_char(("createdAt" AT TIME ZONE ${TZ})::date, 'YYYY-MM-DD') AS day, count(*)::int AS count
    FROM "JobView" WHERE "createdAt" >= ${from} AND "createdAt" < ${to} GROUP BY 1 ORDER BY 1`;
}

export function dailyApplicationClicks({ from, to }: Range) {
  return db.$queryRaw<DayCount[]>`
    SELECT to_char(("createdAt" AT TIME ZONE ${TZ})::date, 'YYYY-MM-DD') AS day, count(*)::int AS count
    FROM "ApplicationClick" WHERE "createdAt" >= ${from} AND "createdAt" < ${to} GROUP BY 1 ORDER BY 1`;
}

export function dailyPublished({ from, to }: Range) {
  return db.$queryRaw<DayCount[]>`
    SELECT to_char(("publishedAt" AT TIME ZONE ${TZ})::date, 'YYYY-MM-DD') AS day, count(*)::int AS count
    FROM "Job" WHERE "publishedAt" >= ${from} AND "publishedAt" < ${to} GROUP BY 1 ORDER BY 1`;
}

export function dailyCommunityClicks({ from, to }: Range) {
  return db.$queryRaw<(DayCount & { channel: CommunityChannel })[]>`
    SELECT to_char(("createdAt" AT TIME ZONE ${TZ})::date, 'YYYY-MM-DD') AS day, channel::text AS channel, count(*)::int AS count
    FROM "CommunityClick" WHERE "createdAt" >= ${from} AND "createdAt" < ${to} GROUP BY 1, 2 ORDER BY 1`;
}

export async function topViewedJobs({ from, to }: Range, limit = 10) {
  const rows = await db.jobView.groupBy({
    by: ["jobId"],
    where: { createdAt: { gte: from, lt: to } },
    _count: { _all: true },
    orderBy: { _count: { jobId: "desc" } },
    take: limit,
  });
  const jobs = await db.job.findMany({
    where: { id: { in: rows.map((r) => r.jobId) } },
    select: { id: true, title: true, slug: true, company: { select: { name: true } } },
  });
  const byId = new Map(jobs.map((j) => [j.id, j]));
  return rows.flatMap((r) => {
    const job = byId.get(r.jobId);
    return job ? [{ ...job, views: r._count._all }] : [];
  });
}

export function popularCategories({ from, to }: Range, limit = 8) {
  return db.$queryRaw<{ name: string; views: number }[]>`
    SELECT c.name AS name, count(*)::int AS views
    FROM "JobView" v JOIN "Job" j ON j.id = v."jobId" JOIN "Category" c ON c.id = j."categoryId"
    WHERE v."createdAt" >= ${from} AND v."createdAt" < ${to}
    GROUP BY c.name ORDER BY views DESC LIMIT ${limit}`;
}

export function topSources({ from, to }: Range, limit = 8) {
  return db.$queryRaw<{ name: string; jobs: number; clicks: number }[]>`
    SELECT s.name AS name,
      (SELECT count(*)::int FROM "Job" j WHERE j."sourceId" = s.id AND j."publishedAt" >= ${from} AND j."publishedAt" < ${to}) AS jobs,
      (SELECT count(*)::int FROM "ApplicationClick" a JOIN "Job" j ON j.id = a."jobId"
         WHERE j."sourceId" = s.id AND a."createdAt" >= ${from} AND a."createdAt" < ${to}) AS clicks
    FROM "JobSource" s ORDER BY clicks DESC, jobs DESC LIMIT ${limit}`;
}

export async function totals({ from, to }: Range) {
  const [views, applications, whatsapp, telegram] = await Promise.all([
    db.jobView.count({ where: { createdAt: { gte: from, lt: to } } }),
    db.applicationClick.count({ where: { createdAt: { gte: from, lt: to } } }),
    db.communityClick.count({ where: { channel: "WHATSAPP", createdAt: { gte: from, lt: to } } }),
    db.communityClick.count({ where: { channel: "TELEGRAM", createdAt: { gte: from, lt: to } } }),
  ]);
  return { views, applications, whatsapp, telegram };
}
