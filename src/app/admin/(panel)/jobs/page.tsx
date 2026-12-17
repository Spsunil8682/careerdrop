import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PlusIcon, SearchIcon } from "lucide-react";
import { JobsTable } from "@/features/admin/components/jobs-table";
import { Pagination } from "@/features/jobs/components/pagination";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { EmptyState } from "@/components/ui/state-views";
import { JOB_STATUSES, JOB_STATUS_LABELS, type JobStatus } from "@/config/options";
import { requireAdmin } from "@/lib/admin-guard";
import * as catalog from "@/repositories/catalog.repository";
import * as jobRepo from "@/repositories/job.repository";

export const metadata: Metadata = { title: "Jobs" };

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

async function List({ searchParams }: { searchParams: PageProps<"/admin/jobs">["searchParams"] }) {
  await requireAdmin();
  const sp = await searchParams;
  const q = one(sp.q).trim().slice(0, 100);
  const status = (JOB_STATUSES as readonly string[]).includes(one(sp.status)) ? (one(sp.status) as JobStatus) : undefined;
  const categoryId = one(sp.category) || undefined;
  const sourceId = one(sp.source) || undefined;
  const featured = one(sp.featured) === "1" ? true : undefined;
  const page = Math.max(1, Number.parseInt(one(sp.page), 10) || 1);

  const [result, categories, sources] = await Promise.all([
    jobRepo.listAdmin({ q: q || undefined, status, categoryId, sourceId, featured, page }),
    catalog.listCategories(),
    catalog.listSources(),
  ]);
  const hrefFor = (p: number) => {
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries({ q, status: status ?? "", category: categoryId ?? "", source: sourceId ?? "", featured: featured ? "1" : "" })) if (v) params.set(k, v);
    if (p > 1) params.set("page", String(p));
    const s = params.toString();
    return s ? `/admin/jobs?${s}` : "/admin/jobs";
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Jobs <span className="text-base font-normal text-muted-foreground">({result.total})</span></h1>
        <div className="flex gap-2">
          <Link href="/admin/jobs/bulk" className={buttonVariants({ variant: "outline" })}>Bulk import</Link>
          <Link href="/admin/jobs/new" className={buttonVariants()}><PlusIcon /> New job</Link>
        </div>
      </div>

      <form role="search" className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-[1fr_9rem_11rem_9rem_auto]">
        <div className="relative sm:col-span-2 lg:col-span-1">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input name="q" defaultValue={q} placeholder="Search title or company" aria-label="Search jobs" className="pl-9" />
        </div>
        <NativeSelect name="status" defaultValue={status ?? ""} aria-label="Status"><option value="">All statuses</option>{JOB_STATUSES.map((s) => <option key={s} value={s}>{JOB_STATUS_LABELS[s]}</option>)}</NativeSelect>
        <NativeSelect name="category" defaultValue={categoryId ?? ""} aria-label="Category"><option value="">All categories</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</NativeSelect>
        <NativeSelect name="source" defaultValue={sourceId ?? ""} aria-label="Source"><option value="">All sources</option>{sources.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</NativeSelect>
        <div className="flex items-center gap-3">
          <label className="flex items-center gap-1.5 text-sm"><input type="checkbox" name="featured" value="1" defaultChecked={featured} className="size-4 accent-brand" /> Featured</label>
          <Button type="submit">Filter</Button>
        </div>
      </form>

      {result.items.length === 0 ? (
        <EmptyState title="No jobs found" description="Try different filters, or add your first job." action={<Link href="/admin/jobs/new" className={buttonVariants()}>New job</Link>} />
      ) : (
        <JobsTable rows={result.items.map((j) => ({ id: j.id, title: j.title, slug: j.slug, company: j.company.name, category: j.category?.name ?? null, source: j.source?.name ?? null, status: j.status, isFeatured: j.isFeatured, isDemo: j.isDemo, updatedAt: j.updatedAt.toISOString(), expiresAt: j.expiresAt?.toISOString() ?? null }))} />
      )}
      <Pagination page={result.page} totalPages={result.totalPages} hrefFor={hrefFor} />
    </div>
  );
}

export default function AdminJobsPage({ searchParams }: PageProps<"/admin/jobs">) {
  return <Suspense fallback={<div className="h-96 animate-pulse rounded-xl bg-muted/40" />}><List searchParams={searchParams} /></Suspense>;
}
