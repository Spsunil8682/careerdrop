import type { Metadata } from "next";
import { Suspense } from "react";
import { AuditList } from "@/features/admin/components/audit-list";
import { Pagination } from "@/features/jobs/components/pagination";
import { requireAdmin } from "@/lib/admin-guard";
import * as audit from "@/repositories/audit.repository";

export const metadata: Metadata = { title: "Activity" };
const PAGE = 50;

async function Content({ searchParams }: { searchParams: PageProps<"/admin/activity">["searchParams"] }) {
  await requireAdmin();
  const sp = await searchParams;
  const page = Math.max(1, Number.parseInt(String(Array.isArray(sp.page) ? sp.page[0] : sp.page ?? "1"), 10) || 1);
  const [entries, total] = await Promise.all([audit.listAudit({ take: PAGE, skip: (page - 1) * PAGE }), audit.countAudit({})]);
  return (
    <div className="space-y-4">
      <div className="rounded-xl border bg-card px-4"><AuditList entries={entries} empty="Nothing has happened yet." /></div>
      <Pagination page={page} totalPages={Math.max(1, Math.ceil(total / PAGE))} hrefFor={(p) => (p > 1 ? `/admin/activity?page=${p}` : "/admin/activity")} />
    </div>
  );
}

export default function Page({ searchParams }: PageProps<"/admin/activity">) {
  return <div className="space-y-5"><div><h1 className="text-2xl font-bold">Activity</h1><p className="text-sm text-muted-foreground">Every change made by admins, API keys and scheduled tasks.</p></div><Suspense fallback={<div className="h-72 animate-pulse rounded-xl bg-muted/40" />}><Content searchParams={searchParams} /></Suspense></div>;
}
