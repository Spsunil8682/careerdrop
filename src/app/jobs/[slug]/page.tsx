import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ApplyPanel } from "@/components/jobs/apply-panel";
import { CompanyAvatar } from "@/components/jobs/company-avatar";
import { JobDescription } from "@/components/jobs/job-description";
import { Badge } from "@/components/ui/badge";
import { Container } from "@/components/ui/container";
import {
  ArrowLeftIcon,
  BriefcaseIcon,
  ClockIcon,
  ExternalLinkIcon,
  MapPinIcon,
  WalletIcon,
} from "@/components/ui/icons";
import {
  categoryLabel,
  experienceLabel,
  jobTypeLabel,
  workModeLabel,
} from "@/lib/constants";
import { formatPostedDate } from "@/lib/utils";
import { getPublishedJobBySlug } from "@/server/job-store";

type Props = PageProps<"/jobs/[slug]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const job = await getPublishedJobBySlug(slug);
  if (!job) return { title: "Job not found" };
  return {
    title: `${job.title} at ${job.company.name}`,
    description: `${job.title} at ${job.company.name}, ${job.location}. ${experienceLabel(job.experience)} experience.`,
  };
}

export default function JobDetailsPage({ params }: Props) {
  return (
    <Container className="py-8">
      <Link href="/jobs" className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-brand-700">
        <ArrowLeftIcon /> All jobs
      </Link>
      <Suspense fallback={<DetailsSkeleton />}>
        <JobDetails params={params} />
      </Suspense>
    </Container>
  );
}

async function JobDetails({ params }: Pick<Props, "params">) {
  const { slug } = await params;
  const job = await getPublishedJobBySlug(slug);
  if (!job) notFound();

  const facts = [
    { icon: MapPinIcon, label: "Location", value: `${job.location} · ${workModeLabel(job.workMode)}` },
    { icon: BriefcaseIcon, label: "Experience", value: experienceLabel(job.experience) },
    { icon: WalletIcon, label: "Salary", value: job.salary ?? "Not disclosed" },
    { icon: ClockIcon, label: "Posted", value: formatPostedDate(job.postedAt) },
  ];

  return (
    <div className="mt-5 grid gap-6 lg:grid-cols-[1fr_340px] lg:items-start">
      <div className="min-w-0 space-y-6">
        <header className="rounded-2xl border border-slate-200 bg-white p-6">
          <div className="flex items-start gap-4">
            <CompanyAvatar name={job.company.name} className="size-14 text-base" />
            <div className="min-w-0">
              <h1 className="text-2xl font-semibold tracking-tight text-balance text-slate-900 sm:text-3xl">
                {job.title}
              </h1>
              <p className="mt-1 text-slate-700">{job.company.name}</p>
            </div>
          </div>
          <div className="mt-4 flex flex-wrap gap-1.5">
            <Badge tone="brand">{categoryLabel(job.category)}</Badge>
            <Badge>{jobTypeLabel(job.jobType)}</Badge>
            <Badge>{workModeLabel(job.workMode)}</Badge>
            {job.featured && <Badge tone="amber">Featured</Badge>}
          </div>
          <dl className="mt-6 grid gap-4 border-t border-slate-100 pt-6 sm:grid-cols-2">
            {facts.map(({ icon: FactIcon, label, value }) => (
              <div key={label} className="flex items-start gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-lg text-slate-600">
                  <FactIcon />
                </span>
                <div>
                  <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</dt>
                  <dd className="text-sm font-medium text-slate-900">{value}</dd>
                </div>
              </div>
            ))}
          </dl>
        </header>

        <section className="rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="text-lg font-semibold text-slate-900">Job description</h2>
          <div className="mt-4">
            <JobDescription text={job.description} />
          </div>
        </section>

        {job.skills.length > 0 && (
          <section className="rounded-2xl border border-slate-200 bg-white p-6">
            <h2 className="text-lg font-semibold text-slate-900">Required skills</h2>
            <ul className="mt-4 flex flex-wrap gap-2">
              {job.skills.map((skill) => (
                <li key={skill} className="rounded-lg bg-slate-100 px-3 py-1.5 text-sm font-medium text-slate-800">
                  {skill}
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="text-lg font-semibold text-slate-900">About {job.company.name}</h2>
          {job.company.about && (
            <p className="mt-3 text-[15px] leading-7 text-slate-700">{job.company.about}</p>
          )}
          {job.company.website ? (
            <a
              href={job.company.website}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-brand-700 hover:underline"
            >
              Visit company website <ExternalLinkIcon />
            </a>
          ) : (
            !job.company.about && (
              <p className="mt-3 text-sm text-slate-600">No company details were provided for this job.</p>
            )
          )}
        </section>
      </div>

      <aside className="lg:sticky lg:top-24">
        <ApplyPanel job={job} />
        <p className="mt-3 px-1 text-xs leading-5 text-slate-500">
          You apply with the employer, not with us. Never pay anyone for a job
          offer or an interview.
        </p>
      </aside>
    </div>
  );
}

function DetailsSkeleton() {
  return (
    <div role="status" aria-label="Loading job" className="mt-5 grid animate-pulse gap-6 lg:grid-cols-[1fr_340px]">
      <div className="space-y-6">
        <div className="h-56 rounded-2xl bg-slate-200" />
        <div className="h-96 rounded-2xl bg-slate-200" />
      </div>
      <div className="h-72 rounded-2xl bg-slate-200" />
    </div>
  );
}
