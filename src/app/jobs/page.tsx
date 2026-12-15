import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { JobCard, JobGridSkeleton } from "@/components/jobs/job-card";
import { JobsExplorer } from "@/components/jobs/jobs-explorer";
import { Pagination } from "@/components/jobs/pagination";
import { buttonClass } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { EmptyState } from "@/components/ui/empty-state";
import { parseJobFilters, queryJobs } from "@/lib/job-query";
import { getPublishedJobs } from "@/server/job-store";

export const metadata: Metadata = {
  title: "Browse developer jobs",
  description: "Search and filter the latest developer jobs by category and experience.",
};

export default function JobsPage({ searchParams }: PageProps<"/jobs">) {
  return (
    <Container className="py-10">
      <h1 className="text-3xl font-semibold tracking-tight text-slate-900">Browse jobs</h1>
      <p className="mt-2 text-slate-600">Newest openings first. Updated daily.</p>
      <div className="mt-6">
        <Suspense fallback={<JobsSkeleton />}>
          <JobsContent searchParams={searchParams} />
        </Suspense>
      </div>
    </Container>
  );
}

async function JobsContent({ searchParams }: Pick<PageProps<"/jobs">, "searchParams">) {
  const filters = parseJobFilters(await searchParams);
  const result = queryJobs(await getPublishedJobs(), filters);
  const first = (result.page - 1) * result.pageSize + 1;
  const last = first + result.items.length - 1;

  return (
    <JobsExplorer filters={filters}>
      <p className="text-sm text-slate-600" aria-live="polite">
        {result.total === 0
          ? "No jobs found"
          : `Showing ${first}–${last} of ${result.total} ${result.total === 1 ? "job" : "jobs"}`}
        {filters.q && (
          <>
            {" "}for <span className="font-medium text-slate-900">“{filters.q}”</span>
          </>
        )}
        <span className="text-slate-400"> · Sorted by newest</span>
      </p>

      {result.items.length > 0 ? (
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          {result.items.map((job) => (
            <JobCard key={job.id} job={job} />
          ))}
        </div>
      ) : (
        <div className="mt-4">
          <EmptyState
            title="No jobs match your search"
            description="Try a different keyword, or remove some filters to see more jobs."
            action={
              <Link href="/jobs" className={buttonClass("secondary", "md")}>
                Clear search and filters
              </Link>
            }
          />
        </div>
      )}

      <Pagination filters={filters} page={result.page} totalPages={result.totalPages} />
    </JobsExplorer>
  );
}

function JobsSkeleton() {
  return (
    <div>
      <div className="h-12 animate-pulse rounded-xl bg-slate-200" />
      <div className="mt-6 grid gap-6 lg:grid-cols-[240px_1fr] lg:gap-8">
        <div className="hidden h-96 animate-pulse rounded-2xl bg-slate-200 lg:block" />
        <JobGridSkeleton count={6} columns={2} />
      </div>
    </div>
  );
}
