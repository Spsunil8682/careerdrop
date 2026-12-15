import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ReportsList } from "@/features/admin/components/reports-list";
import { Pagination } from "@/features/jobs/components/pagination";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/state-views";
import { requireAdmin } from "@/lib/admin-guard";
import { cn } from "@/lib/utils";
import { listReports } from "@/repositories/report.repository";

export const metadata: Metadata = { title: "Reports" };
const FILTERS = [["OPEN", "Open"], ["RESOLVED", "Resolved"], ["DISMISSED", "Dismissed"], ["", "All"]] as const;

async function Content({ searchParams }: { searchParams: PageProps<"/admin/reports">["searchParams"] }) {
  await requireAdmin();
  const sp = await searchParams;
  const raw = Array.isArray(sp.status) ? sp.status[0] : sp.status;
  const status = raw === undefined ? "OPEN" : raw;
  const filter = status === "OPEN" || status === "RESOLVED" || status === "DISMISSED" ? status : undefined;
  const page = Math.max(1, Number.parseInt(String(Array.isArray(sp.page) ? sp.page[0] : sp.page ?? "1"), 10) || 1);
  const result = await listReports({ status: filter, page });
  const hrefFor = (p: number) => `/admin/reports?status=${filter ?? ""}${p > 1 ? `&page=${p}` : ""}`;
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by status">
        {FILTERS.map(([value, label]) => <Link key={label} href={`/admin/reports?status=${value}`} className={cn(buttonVariants({ variant: (filter ?? "") === value ? "default" : "outline", size: "sm" }))}>{label}</Link>)}
      </div>
      {result.items.length === 0 ? <EmptyState title="No reports here" description="Reports from visitors about expired or suspicious jobs appear here." /> : (
        <ReportsList reports={result.items.map((r) => ({ id: r.id, reason: r.reason, details: r.details, reporterEmail: r.reporterEmail, status: r.status, createdAt: r.createdAt.toISOString(), resolutionNote: r.resolutionNote, job: { id: r.job.id, title: r.job.title, company: r.job.company.name, status: r.job.status } }))} />
      )}
      <Pagination page={result.page} totalPages={result.totalPages} hrefFor={hrefFor} />
    </div>
  );
}

export default function Page({ searchParams }: PageProps<"/admin/reports">) {
  return <div className="space-y-5"><h1 className="text-2xl font-bold">Reported jobs</h1><Suspense fallback={<div className="h-72 animate-pulse rounded-xl bg-muted/40" />}><Content searchParams={searchParams} /></Suspense></div>;
}
