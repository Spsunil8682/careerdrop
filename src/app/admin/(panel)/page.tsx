import Link from "next/link";
import { PlusIcon } from "lucide-react";
import { Suspense } from "react";
import { CommunityChart, DailyAreaChart, DailyBarChart } from "@/features/admin/components/charts";
import { StatCard } from "@/features/admin/components/stat-card";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { requireAdmin } from "@/lib/admin-guard";
import { cn } from "@/lib/utils";
import { RANGE_PRESETS, getDashboard, parseRange } from "@/services/analytics.service";
import * as reports from "@/repositories/report.repository";

type Search = Promise<Record<string, string | string[] | undefined>>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

function Ranking({ title, rows, empty }: { title: string; rows: { label: string; href?: string; value: number }[]; empty: string }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <Card>
      <CardHeader><CardTitle className="text-sm">{title}</CardTitle></CardHeader>
      <CardContent>
        {rows.length === 0 ? <p className="text-sm text-muted-foreground">{empty}</p> : (
          <ol className="space-y-2.5">
            {rows.map((r) => (
              <li key={r.label} className="space-y-1">
                <div className="flex justify-between gap-3 text-sm">
                  {r.href ? <Link href={r.href} className="truncate hover:underline">{r.label}</Link> : <span className="truncate">{r.label}</span>}
                  <span className="tabular-nums text-muted-foreground">{r.value.toLocaleString("en-IN")}</span>
                </div>
                <div className="h-1.5 rounded-full bg-muted"><div className="h-full rounded-full bg-brand" style={{ width: `${(r.value / max) * 100}%` }} /></div>
              </li>
            ))}
          </ol>
        )}
      </CardContent>
    </Card>
  );
}

async function Dashboard({ searchParams }: { searchParams: Search }) {
  await requireAdmin();
  const sp = await searchParams;
  const range = parseRange({ range: one(sp.range), from: one(sp.from), to: one(sp.to) });
  const [d, openReports] = await Promise.all([getDashboard(range), reports.openReportCount()]);
  const first = range.days[0]!;
  const last = range.days[range.days.length - 1]!;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><h1 className="text-2xl font-bold">Overview</h1><p className="text-sm text-muted-foreground">{first} to {last}</p></div>
        <div className="flex flex-wrap items-center gap-2">
          {RANGE_PRESETS.map((p) => (
            <Link key={p.value} href={`/admin?range=${p.value}`} aria-current={range.preset === p.value ? "true" : undefined} className={cn(buttonVariants({ variant: range.preset === p.value ? "default" : "outline", size: "sm" }))}>{p.label}</Link>
          ))}
          <form className="flex w-full flex-wrap items-center gap-1.5 sm:w-auto sm:flex-nowrap" action="/admin">
            <label className="sr-only" htmlFor="from">From</label>
            <input id="from" name="from" type="date" defaultValue={first} max={last} className="h-7 min-w-0 flex-1 rounded-lg border bg-background px-2 text-xs sm:flex-none" />
            <span aria-hidden="true">–</span>
            <label className="sr-only" htmlFor="to">To</label>
            <input id="to" name="to" type="date" defaultValue={last} className="h-7 min-w-0 flex-1 rounded-lg border bg-background px-2 text-xs sm:flex-none" />
            <button type="submit" className={buttonVariants({ variant: "outline", size: "sm" })}>Apply</button>
          </form>
          <Link href="/admin/jobs/new" className={buttonVariants({ size: "sm" })}><PlusIcon /> New job</Link>
        </div>
      </div>

      <section aria-label="Job totals" className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-5">
        <StatCard label="Total jobs" value={d.jobs.total} />
        <StatCard label="Active jobs" value={d.jobs.active} hint="Live on the site" />
        <StatCard label="Draft jobs" value={d.jobs.draft} />
        <StatCard label="Expired jobs" value={d.jobs.expired} />
        <StatCard label="Open reports" value={openReports} hint={openReports ? "Needs review" : "All clear"} />
      </section>
      <section aria-label="Activity in period" className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatCard label="Job views" value={d.totals.views} />
        <StatCard label="Application clicks" value={d.totals.applications} />
        <StatCard label="WhatsApp clicks" value={d.totals.whatsapp} />
        <StatCard label="Telegram clicks" value={d.totals.telegram} />
      </section>

      <section className="grid grid-cols-1 gap-4 lg:grid-cols-2" aria-label="Charts">
        <DailyAreaChart title="Daily job views" data={d.series.views} />
        <DailyAreaChart title="Application clicks" data={d.series.applicationClicks} color="#3b6fd4" />
        <DailyBarChart title="Jobs published per day" data={d.series.published} />
        <CommunityChart data={d.series.community} />
      </section>

      <section className="grid grid-cols-1 gap-4 lg:grid-cols-3" aria-label="Rankings">
        <Ranking title="Most viewed jobs" empty="No views in this period." rows={d.topJobs.map((j) => ({ label: `${j.title} · ${j.company.name}`, href: `/admin/jobs/${j.id}`, value: j.views }))} />
        <Ranking title="Popular categories" empty="No views in this period." rows={d.categories.map((c) => ({ label: c.name, value: c.views }))} />
        <Ranking title="Top job sources" empty="No apply clicks or new jobs in this period." rows={d.sources.map((s) => ({ label: `${s.name} (${s.jobs} jobs)`, value: s.clicks }))} />
      </section>
    </div>
  );
}

export default function AdminHome({ searchParams }: PageProps<"/admin">) {
  return (
    <Suspense fallback={<div className="space-y-4"><Skeleton className="h-8 w-48" /><Skeleton className="h-72" /></div>}>
      <Dashboard searchParams={searchParams} />
    </Suspense>
  );
}
