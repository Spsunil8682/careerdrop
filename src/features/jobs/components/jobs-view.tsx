import { Suspense } from "react";
import { CommunityCta } from "@/features/community/components/community-cta";
import { EmptyState } from "@/components/ui/state-views";
import { buttonVariants } from "@/components/ui/button";
import { getFilterOptions, getJobList } from "@/services/public-jobs";
import type { JobQuery } from "@/repositories/job.repository";
import { activeFilterCount, filtersToSearchParams, parseJobFilters, type JobFilters } from "@/validators/filters";
import Link from "next/link";
import { JobFilterBar } from "./job-filters";
import { JobCard, JobListSkeleton } from "./job-card";
import { Pagination } from "./pagination";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/**
 * Shared by /jobs and every landing page. `preset` is the part of the query the page itself fixes
 * (for example remote only), layered over whatever the visitor chose in the URL.
 */
export async function JobsView({ searchParams, basePath, preset = {}, lockedKeys = [], emptyHint }: { searchParams: SearchParams; basePath: string; preset?: Partial<JobQuery>; lockedKeys?: (keyof JobFilters)[]; emptyHint?: string }) {
  const filters = parseJobFilters(await searchParams);
  const query: JobQuery = { ...filters, ...preset };
  const [result, options] = await Promise.all([getJobList(query), getFilterOptions()]);

  const hrefFor = (page: number) => {
    const qs = filtersToSearchParams({ ...filters, page }).toString();
    return qs ? `${basePath}?${qs}` : basePath;
  };
  const refined = activeFilterCount(filters) > 0 || Boolean(filters.q) || result.page > 1;
  const from = result.total === 0 ? 0 : (result.page - 1) * result.pageSize + 1;
  const to = Math.min(result.page * result.pageSize, result.total);

  return (
    <div className="group/jobs grid grid-cols-1 gap-6 lg:grid-cols-[18rem_1fr] lg:items-start">
      {/* Filtered and paginated views duplicate the base page, so keep them out of search results. */}
      {refined && <meta name="robots" content="noindex,follow" />}
      <div className="lg:sticky lg:top-20 lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto">
        <JobFilterBar filters={filters} options={options} total={result.total} basePath={basePath} lockedKeys={lockedKeys} />
      </div>
      <section aria-live="polite" className="min-w-0 space-y-5 transition-opacity group-has-[[data-pending]]/jobs:opacity-60">
        <p className="text-sm text-muted-foreground">
          {result.total === 0 ? "No jobs found" : <>Showing <strong className="text-foreground">{from}–{to}</strong> of <strong className="text-foreground">{result.total}</strong> {result.total === 1 ? "job" : "jobs"}, newest first</>}
        </p>
        {result.items.length === 0 ? (
          <EmptyState
            title="No jobs match your search"
            description={emptyHint ?? "Try removing a filter or searching for a broader term. New jobs are added every day."}
            action={refined ? <Link href={basePath} className={buttonVariants({ variant: "outline" })}>Clear filters</Link> : undefined}
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {result.items.map((job) => <JobCard key={job.id} job={job} />)}
          </div>
        )}
        <Pagination page={result.page} totalPages={result.totalPages} hrefFor={hrefFor} />
        <Suspense fallback={null}><CommunityCta placement="jobs" /></Suspense>
      </section>
    </div>
  );
}

export function JobsViewFallback() {
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[18rem_1fr]">
      <div className="hidden h-96 animate-pulse rounded-2xl border bg-card lg:block" aria-hidden="true" />
      <JobListSkeleton />
    </div>
  );
}
