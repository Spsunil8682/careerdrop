import { db } from "@/lib/db";
import { SITE } from "@/config/site";
import type { DateRange } from "@/services/analytics.service";

export type Row = { label: string; value: number };
type Group = Row & { category: string };
type Activity = { day: string; count: number; visitors: number; views: number; clicks: number };

export async function eventReport({ from, to, days }: DateRange, interval: "day" | "week" | "month") {
  const previous = new Date(from.getTime() - (to.getTime() - from.getTime()));
  const [counts, series, channels, ranked] = await Promise.all([
    db.analyticsEvent.groupBy({
      by: ["kind"],
      where: { createdAt: { gte: from, lt: to } },
      _count: { _all: true },
    }),
    db.$queryRaw<Activity[]>`
 WITH periods AS (
 SELECT DISTINCT date_trunc(${interval},day)::date AS period
 FROM generate_series(${days[0]}::date::timestamp,${days.at(-1)}::date::timestamp,interval '1 day') AS day
 ), events AS (
 SELECT date_trunc(${interval},("createdAt" AT TIME ZONE 'UTC') AT TIME ZONE ${SITE.timeZone})::date AS period,
 visitor,kind FROM "AnalyticsEvent" WHERE "createdAt">=${from} AND "createdAt"<${to}
 )
 SELECT to_char(period,'YYYY-MM-DD') AS day,count(kind)::int AS count,count(DISTINCT visitor)::int AS visitors,
 count(*) FILTER(WHERE kind='job_view')::int AS views,count(*) FILTER(WHERE kind='apply_click')::int AS clicks
 FROM periods LEFT JOIN events USING(period) GROUP BY period ORDER BY period`,
    db.$queryRaw<Group[]>`
 WITH visits AS (
 SELECT DISTINCT ON (session) session, visitor,device,source,medium,campaign FROM "AnalyticsEvent"
 WHERE "createdAt">=${from} AND "createdAt"<${to}
 ORDER BY session,(kind='page_view') DESC,"createdAt",id
 )
 SELECT 'traffic' AS category,'Visits' AS label,count(*)::int AS value FROM visits
 UNION ALL SELECT 'traffic','Visitors',count(DISTINCT visitor)::int FROM visits
 UNION ALL SELECT 'device',device,count(*)::int FROM visits GROUP BY device
 UNION ALL (SELECT 'source',concat_ws(' / ',coalesce(source,'Direct'),medium),count(*)::int FROM visits GROUP BY 2 ORDER BY 3 DESC,2 LIMIT 10)
 UNION ALL (SELECT 'campaign',campaign,count(*)::int FROM visits WHERE campaign IS NOT NULL GROUP BY campaign ORDER BY 3 DESC,2 LIMIT 10)`,
    db.$queryRaw<Group[]>`
 WITH jobs AS (
 SELECT "jobId",count(*) FILTER(WHERE kind='job_view' AND "createdAt">=${from}) AS views,
 count(*) FILTER(WHERE kind='job_view' AND "createdAt"<${from}) AS prior,
 count(*) FILTER(WHERE kind='apply_click' AND "createdAt">=${from}) AS clicks
 FROM "AnalyticsEvent" WHERE kind IN ('job_view','apply_click') AND "createdAt">=${previous} AND "createdAt"<${to}
 GROUP BY "jobId"
 ), dimensions AS (
 SELECT j.id,j.title||' · '||c.name AS title,c.name AS company,k.name AS category,coalesce(j.city,j.location) AS location,
 views,prior,clicks FROM jobs e JOIN "Job" j ON j.id=e."jobId" JOIN "Company" c ON c.id=j."companyId"
 LEFT JOIN "Category" k ON k.id=j."categoryId"
 ), metrics AS (
 SELECT 'views' AS category,title AS label,views AS value FROM dimensions
 UNION ALL SELECT 'clicks',title,clicks FROM dimensions
 UNION ALL SELECT 'company',company,sum(views) FROM dimensions GROUP BY company
 UNION ALL SELECT 'category',category,sum(views) FROM dimensions GROUP BY category
 UNION ALL SELECT 'location',location,sum(views-prior) FROM dimensions GROUP BY location
 UNION ALL SELECT 'skill',s.name,sum(views-prior) FROM dimensions d JOIN "JobSkill" js ON js."jobId"=d.id JOIN "Skill" s ON s.id=js."skillId" GROUP BY s.name
 UNION ALL SELECT 'filters',detail,count(*) FROM "AnalyticsEvent" WHERE kind='filter' AND "createdAt">=${from} AND "createdAt"<${to} GROUP BY detail
 UNION ALL SELECT 'contacts',detail,count(*) FROM "AnalyticsEvent" WHERE kind='hr_contact' AND "createdAt">=${from} AND "createdAt"<${to} GROUP BY detail
 ), ranked AS (
 SELECT category,label,value::int,row_number() OVER(PARTITION BY category ORDER BY value DESC,label) AS position FROM metrics WHERE value>0 AND label IS NOT NULL
 ) SELECT category,label,value FROM ranked WHERE position<=10 ORDER BY category,position`,
  ]);
  const groups: Record<string, Row[]> = {};
  for (const { category, label, value } of [...channels, ...ranked])
    (groups[category] ??= []).push({ label, value });
  const events: Record<string, number> = Object.fromEntries(counts.map((r) => [r.kind, r._count._all]));
  const traffic = Object.fromEntries(groups.traffic.map((row) => [row.label, row.value]));
  const conversion = events.job_view ? (100 * (events.apply_click ?? 0)) / events.job_view : null;
  return { groups, traffic, events, series, conversion };
}
