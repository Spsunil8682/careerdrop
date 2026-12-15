import Link from "next/link";
import { Suspense } from "react";
import { JobCard, JobGridSkeleton } from "@/components/jobs/job-card";
import { SearchBar } from "@/components/jobs/search-bar";
import { buttonClass } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { EmptyState } from "@/components/ui/empty-state";
import { ArrowRightIcon } from "@/components/ui/icons";
import { CATEGORIES } from "@/lib/constants";
import { jobsHref, sortNewest } from "@/lib/job-query";
import { getPublishedJobs } from "@/server/job-store";

export default function HomePage() {
  return (
    <>
      <section className="border-b border-slate-200 bg-gradient-to-b from-brand-50 to-slate-50">
        <Container className="py-14 text-center sm:py-20">
          <p className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-1 text-sm font-medium text-brand-800 ring-1 ring-brand-200">
            <span className="size-2 rounded-full bg-brand-500" /> New jobs added every day
          </p>
          <h1 className="mx-auto mt-5 max-w-3xl text-4xl font-semibold tracking-tight text-balance text-slate-900 sm:text-5xl">
            Find your next developer job
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-lg text-pretty text-slate-600">
            Hand-picked openings for developers. Apply on the original posting
            or contact the recruiter directly. No sign-up needed.
          </p>
          <div className="mx-auto mt-8 max-w-2xl">
            <SearchBar />
          </div>
        </Container>
      </section>

      <Suspense fallback={<HomeSkeleton />}>
        <HomeContent />
      </Suspense>
    </>
  );
}

async function HomeContent() {
  const jobs = sortNewest(await getPublishedJobs());
  const featured = jobs.filter((job) => job.featured).slice(0, 3);
  // Don't repeat the featured cards directly below themselves.
  const latest = jobs.filter((job) => !featured.includes(job)).slice(0, 6);
  const counts = new Map<string, number>();
  for (const job of jobs) counts.set(job.category, (counts.get(job.category) ?? 0) + 1);

  return (
    <Container className="space-y-14 py-12">
      <section aria-labelledby="categories-heading">
        <h2 id="categories-heading" className="text-xl font-semibold text-slate-900">
          Browse by category
        </h2>
        <ul className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {CATEGORIES.map((category) => {
            const count = counts.get(category.value) ?? 0;
            return (
              <li key={category.value}>
                <Link
                  href={jobsHref({ categories: [category.value] })}
                  className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 transition hover:border-brand-500 hover:shadow-sm"
                >
                  <span className="font-medium text-slate-900">{category.label}</span>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
                    {count} {count === 1 ? "job" : "jobs"}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      {featured.length > 0 && (
        <section aria-labelledby="featured-heading">
          <h2 id="featured-heading" className="text-xl font-semibold text-slate-900">
            Featured jobs
          </h2>
          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {featured.map((job) => (
              <JobCard key={job.id} job={job} />
            ))}
          </div>
        </section>
      )}

      <section aria-labelledby="latest-heading">
        <div className="flex items-center justify-between gap-4">
          <h2 id="latest-heading" className="text-xl font-semibold text-slate-900">
            Latest jobs
          </h2>
          <Link href="/jobs" className="flex items-center gap-1 text-sm font-medium text-brand-700 hover:underline">
            View all {jobs.length} jobs <ArrowRightIcon />
          </Link>
        </div>
        {latest.length > 0 ? (
          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {latest.map((job) => (
              <JobCard key={job.id} job={job} />
            ))}
          </div>
        ) : (
          <div className="mt-5">
            <EmptyState
              title="No jobs yet"
              description="New openings are added every day. Check back soon."
            />
          </div>
        )}
        {jobs.length > featured.length + latest.length && (
          <div className="mt-8 text-center">
            <Link href="/jobs" className={buttonClass("secondary", "lg")}>
              Browse all jobs <ArrowRightIcon />
            </Link>
          </div>
        )}
      </section>
    </Container>
  );
}

function HomeSkeleton() {
  return (
    <Container className="space-y-10 py-12">
      <div className="grid animate-pulse grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i} className="h-12 rounded-xl bg-slate-200" />
        ))}
      </div>
      <JobGridSkeleton count={6} />
    </Container>
  );
}
