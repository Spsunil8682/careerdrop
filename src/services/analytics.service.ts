import { SITE } from "@/config/site";
import * as analytics from "@/repositories/analytics.repository";
import * as jobs from "@/repositories/job.repository";

export const RANGE_PRESETS = [
  { value: "7d", label: "Last 7 days", days: 7 },
  { value: "30d", label: "Last 30 days", days: 30 },
  { value: "90d", label: "Last 90 days", days: 90 },
] as const;

const fmtDay = (d: Date, tz: string) => new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);

/** Offset (ms) of `tz` from UTC at the given instant. */
function tzOffset(at: Date, tz: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit",
  }).formatToParts(at);
  const v = (t: string) => Number(parts.find((p) => p.type === t)!.value);
  return Date.UTC(v("year"), v("month") - 1, v("day"), v("hour"), v("minute"), v("second")) - at.getTime();
}

/** The instant a calendar day (YYYY-MM-DD) starts in `tz`. */
export function startOfDay(day: string, tz: string = SITE.timeZone): Date {
  const [y, m, d] = day.split("-").map(Number);
  const guess = new Date(Date.UTC(y, m - 1, d));
  return new Date(guess.getTime() - tzOffset(new Date(guess.getTime() - tzOffset(guess, tz)), tz));
}

export interface DateRange {
  from: Date;
  to: Date; // exclusive
  /** Inclusive list of calendar days (YYYY-MM-DD) in the site timezone. */
  days: string[];
  preset: string | null;
}

const addDays = (day: string, n: number) => {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
};

/** Parses `?range=30d` or `?from=2026-12-01&to=2026-12-14` (inclusive). Falls back to 30 days. */
export function parseRange(params: { range?: string; from?: string; to?: string }, now = new Date()): DateRange {
  const tz = SITE.timeZone;
  const today = fmtDay(now, tz);
  const isDay = (s?: string): s is string => !!s && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));

  let first: string;
  let last: string;
  let preset: string | null = null;
  if (isDay(params.from) && isDay(params.to) && params.from <= params.to) {
    first = params.from;
    last = params.to > today ? today : params.to;
    if (first > last) first = last;
    // Cap at one year so a typo can't scan the whole history.
    if (Date.parse(last) - Date.parse(first) > 366 * 86_400_000) first = addDays(last, -365);
  } else {
    const p = RANGE_PRESETS.find((r) => r.value === params.range) ?? RANGE_PRESETS[1];
    preset = p.value;
    last = today;
    first = addDays(today, -(p.days - 1));
  }
  const days: string[] = [];
  for (let d = first; d <= last; d = addDays(d, 1)) days.push(d);
  return { from: startOfDay(first, tz), to: startOfDay(addDays(last, 1), tz), days, preset };
}

const fill = (days: string[], rows: analytics.DayCount[]) => {
  const byDay = new Map(rows.map((r) => [r.day, r.count]));
  return days.map((day) => ({ day, count: byDay.get(day) ?? 0 }));
};

export async function getDashboard(range: DateRange) {
  const r = { from: range.from, to: range.to };
  const [status, totals, views, clicks, published, community, topJobs, categories, sources] = await Promise.all([
    jobs.statusCounts(),
    analytics.totals(r),
    analytics.dailyViews(r),
    analytics.dailyApplicationClicks(r),
    analytics.dailyPublished(r),
    analytics.dailyCommunityClicks(r),
    analytics.topViewedJobs(r),
    analytics.popularCategories(r),
    analytics.topSources(r),
  ]);
  const liveNow = await jobs.countLive(new Date());
  return {
    jobs: {
      total: Object.values(status).reduce((a, b) => a + b, 0),
      active: liveNow,
      draft: status.DRAFT ?? 0,
      expired: status.EXPIRED ?? 0,
      archived: status.ARCHIVED ?? 0,
    },
    totals,
    series: {
      views: fill(range.days, views),
      applicationClicks: fill(range.days, clicks),
      published: fill(range.days, published),
      community: range.days.map((day) => ({
        day,
        whatsapp: community.find((c) => c.day === day && c.channel === "WHATSAPP")?.count ?? 0,
        telegram: community.find((c) => c.day === day && c.channel === "TELEGRAM")?.count ?? 0,
      })),
    },
    topJobs,
    categories,
    sources,
  };
}
