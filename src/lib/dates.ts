import { SITE } from "@/config/site";

export function formatDate(date: Date | string | null | undefined): string | null {
  if (!date) return null;
  return new Date(date).toLocaleDateString(SITE.locale, {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: SITE.timeZone,
  });
}

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** "Just now", "5 hours ago", "Yesterday", "3 days ago", then a calendar date. */
export function formatRelative(date: Date | string, now = Date.now()): string {
  const diff = now - new Date(date).getTime();
  if (diff < HOUR) return "Just now";
  if (diff < DAY) {
    const h = Math.floor(diff / HOUR);
    return `${h} hour${h === 1 ? "" : "s"} ago`;
  }
  const d = Math.floor(diff / DAY);
  if (d === 1) return "Yesterday";
  if (d < 30) return `${d} days ago`;
  return formatDate(date) ?? "";
}

export function daysAgo(n: number, from = Date.now()): Date {
  return new Date(from - n * DAY);
}
