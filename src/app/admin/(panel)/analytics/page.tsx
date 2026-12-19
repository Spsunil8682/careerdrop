import Link from "next/link";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/admin-guard";
import { StatCard } from "@/features/admin/components/stat-card";
import { DailyAreaChart } from "@/features/admin/components/charts";
import { buttonVariants } from "@/components/ui/button";
import { parseRange, RANGE_PRESETS } from "@/services/analytics.service";
import { eventReport, type Row } from "@/repositories/event-report";

export const metadata = { title: "Analytics" };
type Props = PageProps<"/admin/analytics">;
const dimensions = {
  views: "Most viewed jobs",
  clicks: "External apply clicks by job",
  company: "Job views by company",
  category: "Job views by category",
  skill: "Trending skills",
  location: "Trending locations",
  source: "Traffic sources · visits",
  campaign: "UTM campaigns · visits",
  device: "Device · visits",
  filters: "Filters used",
  contacts: "HR contact actions",
};
function Ranking({ title, rows = [], trend = false }: { title: string; rows?: Row[]; trend?: boolean }) {
  const max = Math.max(1, ...rows.map((row) => row.value));
  return (
    <section className="min-w-0 rounded-xl border bg-card p-4">
      <h2 className="font-semibold">{title}</h2>
      {trend && (
        <p className="text-xs text-muted-foreground">Increase in job views over the previous equal period</p>
      )}
      {!rows.length && (
        <p className="py-5 text-sm text-muted-foreground">
          {trend ? "No increases this period" : "No activity this period"}
        </p>
      )}
      <ol className="mt-3 space-y-3">
        {rows.map(({ label, value }, i) => (
          <li key={i} className="text-sm">
            <div className="flex justify-between gap-3">
              <span className="truncate" title={label}>
                {label}
              </span>
              <strong className="tabular-nums">
                {trend ? "+" : ""}
                {value.toLocaleString("en-IN")}
              </strong>
            </div>
            <div className="mt-1 h-1 rounded bg-muted">
              <div className="h-full rounded bg-brand" style={{ width: (100 * value) / max + "%" }} />
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
async function Report({ searchParams }: Props) {
  await requireAdmin();
  const params = await searchParams;
  const string = (name: string) => (typeof params[name] === "string" ? params[name] : undefined);
  const range = parseRange({ from: string("from"), to: string("to"), range: string("range") });
  const interval = params.interval === "month" || params.interval === "week" ? params.interval : "day";
  const { events, series, traffic, groups, conversion } = await eventReport(range, interval);
  const from = range.days[0],
    to = range.days.at(-1);
  const rows = (labels: Record<string, string>) =>
    Object.entries(labels).map(([key, label]) => ({ label, value: events[key] ?? 0 }));
  return (
    <div className="space-y-5">
      <header>
        <h1 className="text-2xl font-bold">Analytics</h1>
        <p className="text-sm text-muted-foreground">
          {from} – {to} · India time · Consenting visitors only
        </p>
      </header>
      <div className="flex flex-wrap items-center gap-2">
        {RANGE_PRESETS.map((p) => (
          <Link
            key={p.value}
            className={buttonVariants({
              size: "sm",
              variant: range.preset === p.value ? "default" : "outline",
            })}
            href={"/admin/analytics?range=" + p.value + "&interval=" + interval}
          >
            {p.label}
          </Link>
        ))}
        <form
          key={from + ":" + to + ":" + interval}
          action="/admin/analytics"
          className="flex flex-wrap items-center gap-2 text-sm"
        >
          <input
            className="rounded-lg border bg-background p-1"
            type="date"
            aria-label="From"
            defaultValue={from}
            name="from"
            required
          />
          <input
            className="rounded-lg border bg-background p-1"
            type="date"
            aria-label="To"
            defaultValue={to}
            name="to"
            required
          />
          <select
            className="rounded-lg border bg-background p-1"
            name="interval"
            aria-label="Group activity"
            defaultValue={interval}
          >
            <option value="day">Daily</option>
            <option value="week">Weekly</option>
            <option value="month">Monthly</option>
          </select>
          <button className={buttonVariants({ size: "sm" })}>Apply</button>
        </form>
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <StatCard
          label="Total visits"
          value={traffic.Visits}
          hint="Sessions expire after 30 minutes of inactivity"
        />
        <StatCard
          label="Unique visitors"
          value={traffic.Visitors}
          hint="Distinct browsers or signed-in visitors"
        />
        <StatCard label="Page views" value={events.page_view ?? 0} />
        <StatCard label="Job views" value={events.job_view ?? 0} />
        <StatCard
          label="External apply clicks"
          value={events.apply_click ?? 0}
          hint="Completed applications are unknown"
        />
        <StatCard
          label="View-to-apply click rate"
          value={conversion === null ? "—" : conversion.toFixed(1) + "%"}
          hint="External apply clicks ÷ job views"
        />
      </div>
      <DailyAreaChart title="Activity" description="All events per selected period" data={series} />
      <details className="rounded-xl border bg-card p-4">
        <summary className="cursor-pointer text-sm font-semibold">Activity breakdown</summary>
        <div className="max-h-72 overflow-auto">
          <table className="mt-3 w-full text-right text-sm tabular-nums">
            <thead>
              <tr>
                {["Starting", "Events", "Visitors", "Job views", "Apply clicks"].map((t) => (
                  <th key={t} className="p-2">
                    {t}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {series.map((r) => (
                <tr key={r.day} className="border-t">
                  {[r.day, r.count, r.visitors, r.views, r.clicks].map((v, i) => (
                    <td className="p-2" key={i}>
                      {v}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
      <div className="grid gap-4 md:grid-cols-2">
        <Ranking
          title="Job and community activity"
          rows={rows({
            job_search: "Job searches",
            filter: "Filters",
            bookmark: "Bookmarks",
            unbookmark: "Bookmarks removed",
            job_share: "Job shares",
            hr_contact: "HR contacts",
            telegram_click: "Telegram",
            whatsapp_click: "WhatsApp",
            registration: "Registrations",
          })}
        />
        <Ranking
          title="Interview engagement"
          rows={rows({
            interview_view: "Views",
            interview_submit: "Submissions",
            interview_like: "Likes",
            interview_comment: "Comments",
            interview_reply: "Replies",
            interview_share: "Shares",
          })}
        />
        {Object.entries(dimensions).map(([key, title]) => (
          <Ranking key={key} title={title} rows={groups[key]} trend={key === "location" || key === "skill"} />
        ))}
      </div>
    </div>
  );
}
export default function Page(props: Props) {
  return (
    <Suspense fallback={<p>Loading analytics…</p>}>
      <Report {...props} />
    </Suspense>
  );
}
