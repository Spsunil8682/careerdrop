import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BadgeIndianRupeeIcon, BriefcaseBusinessIcon, BuildingIcon, CalendarClockIcon, FlagIcon, GlobeIcon, MapPinIcon } from "lucide-react";
import { CommunityCta } from "@/features/community/components/community-cta";
import { ApplyPanel, MobileApplyBar } from "@/features/jobs/components/apply-panel";
import { CompanyLogo } from "@/features/jobs/components/company-logo";
import { JobCard } from "@/features/jobs/components/job-card";
import { PostedDate } from "@/features/jobs/components/posted-date";
import { ShareButton } from "@/features/jobs/components/share-button";
import { ViewBeacon } from "@/features/jobs/components/view-beacon";
import { Bookmark } from "@/features/jobs/components/bookmark";
import { JsonLd } from "@/components/seo/json-ld";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { Skeleton } from "@/components/ui/skeleton";
import { Breadcrumbs } from "@/components/ui/page-header";
import { EMPLOYMENT_TYPE_LABELS, WORK_MODE_LABELS } from "@/config/options";
import { formatDate } from "@/lib/dates";
import type { PublicJobDetail } from "@/lib/job-dto";
import { buildMetadata, jobPostingJsonLd } from "@/lib/seo";
import { hostOf } from "@/lib/url";
import { getJobBySlug, getJobRelationKeys, getRelatedJobs, getTopJobSlugs } from "@/services/public-jobs";

/** Needs at least one param with Cache Components; other jobs render on first visit and are then cached. */
export async function generateStaticParams() {
  try {
    const slugs = await getTopJobSlugs(30);
    if (slugs.length) return slugs.map((slug) => ({ slug }));
  } catch {
    // Database not reachable at build time.
  }
  return [{ slug: "sample-job" }];
}

export async function generateMetadata({ params }: PageProps<"/jobs/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const job = await getJobBySlug(slug);
  if (!job) return { title: "Job not found", robots: { index: false } };
  const closed = job.closed;
  const where = job.location ? ` in ${job.location}` : "";
  const title = job.seoTitle ?? `${job.title} at ${job.company.name}${where}`;
  const description = job.seoDescription ?? `${job.title} at ${job.company.name}${where}. ${[job.experienceText, job.salaryText, job.skills.slice(0, 5).map((s) => s.name).join(", ")].filter(Boolean).join(" · ")}. Apply on the original posting.`;
  // Closed jobs stay reachable (so old links explain what happened) but leave search results.
  return buildMetadata({ title, description, path: `/jobs/${job.slug}`, type: "article", noindex: closed || job.isDemo });
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="text-lg font-semibold">{title}</h2>
      {children}
    </section>
  );
}

const BulletList = ({ items }: { items: string[] }) => (
  <ul className="list-disc space-y-1.5 pl-5 text-sm leading-relaxed marker:text-muted-foreground">{items.map((i, n) => <li key={n}>{i}</li>)}</ul>
);

function Fact({ icon, label, children }: { icon: React.ReactNode; label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-2.5">
      <span className="mt-0.5 text-muted-foreground [&>svg]:size-4" aria-hidden="true">{icon}</span>
      <div><dt className="text-xs text-muted-foreground">{label}</dt><dd className="text-sm font-medium">{children}</dd></div>
    </div>
  );
}

async function Related({ slug }: { slug: string }) {
  const keys = await getJobRelationKeys(slug);
  if (!keys) return null;
  const related = await getRelatedJobs(keys);
  if (!related.length) return null;
  return (
    <section aria-labelledby="related-heading" className="space-y-4">
      <h2 id="related-heading" className="text-xl font-semibold">Related jobs</h2>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">{related.map((j) => <JobCard key={j.id} job={j} />)}</div>
    </section>
  );
}

function JobBody({ job }: { job: PublicJobDetail }) {
  return (
    <div className="space-y-8">
      <Section title="Job description">
        <div className="space-y-3 text-sm leading-relaxed">
          {job.description.split(/\n{2,}/).map((p, i) => <p key={i} className="whitespace-pre-line">{p}</p>)}
        </div>
      </Section>
      {job.responsibilities.length > 0 && <Section title="Responsibilities"><BulletList items={job.responsibilities} /></Section>}
      {job.qualifications.length > 0 && <Section title="Qualifications"><BulletList items={job.qualifications} /></Section>}
      {job.skills.length > 0 && (
        <Section title="Required skills">
          <ul className="flex flex-wrap gap-2">
            {job.skills.map((s) => <li key={s.slug}><Link href={`/jobs?skills=${s.slug}`}><Badge variant="secondary">{s.name}</Badge></Link></li>)}
          </ul>
        </Section>
      )}
    </div>
  );
}

async function JobContent({ params }: { params: PageProps<"/jobs/[slug]">["params"] }) {
  const { slug } = await params;
  const job = await getJobBySlug(slug);
  if (!job) notFound();

  const closed = job.closed;
  const posted = job.originalPostedAt ?? job.postedAt;
  const sourceHost = hostOf(job.sourceUrl);
  const crumbs = [
    { name: "Jobs", href: "/jobs" },
    ...(job.category ? [{ name: job.category.name, href: `/jobs/category/${job.category.slug}` }] : []),
    { name: job.title, href: `/jobs/${job.slug}` },
  ];
  const identity = { title: job.title, company: job.company.name };

  return (
    <>
      <JsonLd data={jobPostingJsonLd(job)} />
      {!closed && <ViewBeacon jobId={job.id} />}
      <Container className="space-y-8 pt-6 pb-28 sm:pt-8 lg:pb-12">
        <Breadcrumbs items={crumbs} />

        {closed && (
          <div role="status" className="rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-sm">
            <p className="font-semibold text-destructive">This job has expired or is no longer accepting applications.</p>
            <p className="mt-1 text-muted-foreground">The details below are kept for reference. <Link href={job.category ? `/jobs/category/${job.category.slug}` : "/jobs"} className="font-medium underline">Browse similar open jobs</Link>.</p>
          </div>
        )}

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1fr_22rem] lg:items-start">
          <article className="min-w-0 space-y-8">
            <header className="space-y-5 rounded-2xl border bg-card p-5 sm:p-6">
              <div className="flex items-start gap-4">
                <CompanyLogo name={job.company.name} logoUrl={job.company.logoUrl} className="size-14" />
                <div className="min-w-0 flex-1">
                  <h1 className="text-2xl leading-tight font-bold text-balance sm:text-3xl">{job.title}</h1>
                  <p className="mt-1 text-base text-muted-foreground">
                    {job.company.websiteUrl ? <a href={job.company.websiteUrl} target="_blank" rel="noopener noreferrer nofollow" className="hover:underline">{job.company.name}</a> : job.company.name}
                  </p>
                </div>
                <ShareButton jobId={job.id} path={`/jobs/${job.slug}`} title={`${job.title} at ${job.company.name}`} />
              </div>
              <div className="flex flex-wrap gap-1.5">
                <Bookmark jobId={job.id} />
                <Badge variant="outline">{WORK_MODE_LABELS[job.workMode]}</Badge>
                <Badge variant="outline">{EMPLOYMENT_TYPE_LABELS[job.employmentType]}</Badge>
                {job.isDemo && <Badge variant="destructive">Demo job</Badge>}
                {job.isFeatured && <Badge className="bg-brand-soft text-brand-ink">Featured</Badge>}
              </div>
              <dl className="grid grid-cols-1 gap-4 border-t pt-5 sm:grid-cols-2">
                {job.location && <Fact icon={<MapPinIcon />} label="Location">{job.location}</Fact>}
                {job.experienceText && <Fact icon={<BriefcaseBusinessIcon />} label="Experience">{job.experienceText}</Fact>}
                {job.salaryText && <Fact icon={<BadgeIndianRupeeIcon />} label="Salary">{job.salaryText}</Fact>}
                {posted && <Fact icon={<CalendarClockIcon />} label="Originally posted"><PostedDate date={posted} /></Fact>}
                {job.expiresAt && <Fact icon={<CalendarClockIcon />} label="Apply before">{formatDate(job.expiresAt)}</Fact>}
                {job.source && (
                  <Fact icon={<GlobeIcon />} label="Source">
                    {job.sourceUrl && sourceHost ? <a href={job.sourceUrl} target="_blank" rel="noopener noreferrer nofollow" className="hover:underline">{job.source.name} ({sourceHost})</a> : job.source.name}
                  </Fact>
                )}
              </dl>
            </header>

            <JobBody job={job} />

            {job.companyDescription && (
              <Section title={`About ${job.company.name}`}>
                <p className="flex gap-2 text-sm leading-relaxed"><BuildingIcon className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />{job.companyDescription}</p>
              </Section>
            )}

            <p className="rounded-xl bg-muted/50 p-4 text-xs leading-relaxed text-muted-foreground">
              CareerDrop is a job aggregator, not the hiring company. This listing was collected from {job.source?.name ?? "a public source"} and may have changed. Always verify details on the original posting, and never pay money to apply for a job.
              {" "}<Link href="/disclaimer" className="underline">Read our disclaimer</Link>.
            </p>
          </article>

          <aside className="space-y-4 lg:sticky lg:top-20">
            <ApplyPanel methods={job.applicationMethods} job={identity} closed={closed} instructions={job.applicationInstructions} />
            <Link href={`/report-job?job=${encodeURIComponent(job.slug)}`} className={`${buttonVariants({ variant: "outline" })} w-full`}>
              <FlagIcon /> Report expired or suspicious job
            </Link>
            <Suspense fallback={null}><CommunityCta placement="job_detail" compact /></Suspense>
          </aside>
        </div>

        <Suspense fallback={null}><Related slug={job.slug} /></Suspense>
      </Container>
      {!closed && <MobileApplyBar methods={job.applicationMethods} />}
    </>
  );
}

function JobPageFallback() {
  return (
    <Container className="space-y-6 py-8" aria-hidden="true">
      <Skeleton className="h-4 w-64" />
      <Skeleton className="h-44 rounded-2xl" />
      <Skeleton className="h-72 rounded-2xl" />
    </Container>
  );
}

/** The page shell renders immediately; the job itself streams in (and unknown slugs resolve to the 404 page). */
export default function JobPage({ params }: PageProps<"/jobs/[slug]">) {
  return <Suspense fallback={<JobPageFallback />}><JobContent params={params} /></Suspense>;
}
