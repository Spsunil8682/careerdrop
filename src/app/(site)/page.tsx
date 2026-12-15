import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { BuildingIcon } from "lucide-react";
import { CommunityCta } from "@/features/community/components/community-cta";
import { CompanyLogo } from "@/features/jobs/components/company-logo";
import { HeroSearch } from "@/features/jobs/components/hero-search";
import { JobSection } from "@/features/jobs/components/job-section";
import { Container } from "@/components/ui/container";
import { SPECIAL_CATEGORY_ROUTES } from "@/config/options";
import { SITE } from "@/config/site";
import { buildMetadata } from "@/lib/seo";
import { getCategoriesWithCounts, getHomeData } from "@/services/public-jobs";

export const metadata: Metadata = {
  ...buildMetadata({ title: `${SITE.name}: ${SITE.tagline}`, description: SITE.description, path: "/" }),
  title: { absolute: `${SITE.name}: ${SITE.tagline}` },
};

const fmt = new Intl.NumberFormat("en-IN");

async function Stats() {
  const { stats } = await getHomeData();
  const items = [
    { label: "Live jobs", value: stats.liveJobs },
    { label: "Hiring companies", value: stats.companies },
    { label: "Remote jobs", value: stats.remoteJobs },
  ];
  return (
    <dl className="mx-auto mt-8 flex max-w-xl justify-center gap-8 sm:gap-12">
      {items.map((i) => (
        <div key={i.label} className="text-center">
          <dd className="text-2xl font-bold tabular-nums sm:text-3xl">{fmt.format(i.value)}</dd>
          <dt className="text-xs text-muted-foreground sm:text-sm">{i.label}</dt>
        </div>
      ))}
    </dl>
  );
}

async function Categories() {
  const categories = (await getCategoriesWithCounts());
  return (
    <section aria-labelledby="categories-heading" className="space-y-5">
      <div>
        <h2 id="categories-heading" className="text-xl font-semibold sm:text-2xl">Popular job categories</h2>
        <p className="mt-1 text-sm text-muted-foreground">Find roles by what you do.</p>
      </div>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {categories.map((c) => (
          <li key={c.id}>
            <Link href={SPECIAL_CATEGORY_ROUTES[c.slug] ?? `/jobs/category/${c.slug}`} className="flex h-full flex-col justify-between gap-1 rounded-xl border bg-card p-4 transition-colors hover:border-brand/60">
              <span className="text-sm leading-snug font-medium">{c.name}</span>
              <span className="text-xs text-muted-foreground">{c.jobCount} {c.jobCount === 1 ? "job" : "jobs"}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

async function HomeJobs() {
  const data = await getHomeData();
  return (
    <>
      <JobSection id="featured" title="Featured opportunities" description="Hand-picked roles worth a look." href="/jobs" jobs={data.featured} />
      <JobSection id="latest" title="Latest job openings" description="Added most recently, newest first." href="/jobs" linkLabel="Explore all jobs" jobs={data.latest} />
      <Suspense fallback={null}><CommunityCta placement="home" /></Suspense>
      <JobSection id="remote" title="Remote opportunities" description="Work from anywhere." href="/remote-jobs" jobs={data.remote} />
      <JobSection id="fresher" title="Fresher jobs" description="Start your career." href="/fresher-jobs" jobs={data.fresher} />
      <JobSection id="internships" title="Internships" description="Learn on the job." href="/internships" jobs={data.internships} />
      {data.companies.length > 0 && (
        <section aria-labelledby="companies-heading" className="space-y-5">
          <h2 id="companies-heading" className="text-xl font-semibold sm:text-2xl">Recently added companies</h2>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {data.companies.map((c) => (
              <li key={c.slug}>
                <Link href={`/jobs?company=${c.slug}`} className="flex items-center gap-3 rounded-xl border bg-card p-3 transition-colors hover:border-brand/60">
                  <CompanyLogo name={c.name} logoUrl={c.logoUrl} className="size-10" />
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium">{c.name}</span>
                    <span className="flex items-center gap-1 text-xs text-muted-foreground"><BuildingIcon className="size-3" aria-hidden="true" />{c.jobCount} open</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

export default function HomePage() {
  return (
    <>
      <section className="border-b bg-muted/30">
        <Container className="py-14 text-center sm:py-20">
          <h1 className="mx-auto max-w-3xl text-4xl font-bold tracking-tight text-balance sm:text-5xl">Your Next Opportunity Starts Here</h1>
          <p className="mx-auto mt-4 max-w-2xl text-base text-muted-foreground text-balance sm:text-lg">Discover the latest tech jobs from multiple platforms, all in one place.</p>
          <div className="mt-8"><HeroSearch /></div>
          <Suspense fallback={<div className="mt-8 h-14" />}><Stats /></Suspense>
        </Container>
      </section>
      <Container className="space-y-14 py-12">
        <Suspense fallback={<div className="h-48" aria-hidden="true" />}><Categories /></Suspense>
        <Suspense fallback={<div className="h-96" aria-hidden="true" />}><HomeJobs /></Suspense>
      </Container>
    </>
  );
}
