import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import {
  BriefcaseIcon,
  ClockIcon,
  MapPinIcon,
  StarIcon,
  WalletIcon,
} from "@/components/ui/icons";
import {
  categoryLabel,
  experienceLabel,
  jobTypeLabel,
  workModeLabel,
} from "@/lib/constants";
import { formatPostedDate } from "@/lib/utils";
import type { Job } from "@/types/job";
import { CompanyAvatar } from "./company-avatar";

export function JobCard({ job }: { job: Job }) {
  return (
    <article className="group relative flex h-full flex-col rounded-2xl border border-slate-200 bg-white p-5 transition hover:border-brand-500 hover:shadow-md">
      <div className="flex items-start gap-4">
        <CompanyAvatar name={job.company.name} />
        <div className="min-w-0 flex-1">
          <h3 className="text-base font-semibold leading-snug text-slate-900">
            {/* The stretched link makes the whole card clickable. */}
            <Link
              href={`/jobs/${job.slug}`}
              className="after:absolute after:inset-0 after:rounded-2xl group-hover:text-brand-700"
            >
              {job.title}
            </Link>
          </h3>
          <p className="mt-0.5 truncate text-sm text-slate-600">{job.company.name}</p>
        </div>
        {job.featured && (
          <Badge tone="amber">
            <StarIcon /> Featured
          </Badge>
        )}
      </div>

      <dl className="mt-4 grid grid-cols-1 gap-x-4 gap-y-2 text-sm text-slate-700 sm:grid-cols-2">
        <div className="flex items-center gap-2">
          <dt className="sr-only">Location</dt>
          <MapPinIcon className="shrink-0 text-slate-400" />
          <dd className="truncate">{job.location}</dd>
        </div>
        <div className="flex items-center gap-2">
          <dt className="sr-only">Experience</dt>
          <BriefcaseIcon className="shrink-0 text-slate-400" />
          <dd>{experienceLabel(job.experience)}</dd>
        </div>
        <div className="flex items-center gap-2">
          <dt className="sr-only">Salary</dt>
          <WalletIcon className="shrink-0 text-slate-400" />
          <dd className={job.salary ? "" : "text-slate-500"}>
            {job.salary ?? "Not disclosed"}
          </dd>
        </div>
        <div className="flex items-center gap-2">
          <dt className="sr-only">Posted</dt>
          <ClockIcon className="shrink-0 text-slate-400" />
          <dd>{formatPostedDate(job.postedAt)}</dd>
        </div>
      </dl>

      <div className="mt-4 flex flex-wrap gap-1.5 border-t border-slate-100 pt-4">
        <Badge tone="brand">{categoryLabel(job.category)}</Badge>
        <Badge>{jobTypeLabel(job.jobType)}</Badge>
        <Badge>{workModeLabel(job.workMode)}</Badge>
      </div>
    </article>
  );
}

export function JobCardSkeleton() {
  return (
    <div className="animate-pulse rounded-2xl border border-slate-200 bg-white p-5">
      <div className="flex gap-4">
        <div className="size-12 rounded-xl bg-slate-200" />
        <div className="flex-1 space-y-2 pt-1">
          <div className="h-4 w-3/4 rounded bg-slate-200" />
          <div className="h-3 w-1/3 rounded bg-slate-100" />
        </div>
      </div>
      <div className="mt-5 grid grid-cols-2 gap-3">
        <div className="h-3 rounded bg-slate-100" />
        <div className="h-3 rounded bg-slate-100" />
        <div className="h-3 rounded bg-slate-100" />
        <div className="h-3 rounded bg-slate-100" />
      </div>
      <div className="mt-5 flex gap-2 border-t border-slate-100 pt-4">
        <div className="h-5 w-16 rounded bg-slate-100" />
        <div className="h-5 w-16 rounded bg-slate-100" />
      </div>
    </div>
  );
}

export function JobGridSkeleton({ count = 6, columns = 3 }: { count?: number; columns?: 2 | 3 }) {
  return (
    <div
      role="status"
      aria-label="Loading jobs"
      className={
        columns === 3
          ? "grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
          : "grid gap-4 md:grid-cols-2"
      }
    >
      {Array.from({ length: count }, (_, i) => (
        <JobCardSkeleton key={i} />
      ))}
    </div>
  );
}
