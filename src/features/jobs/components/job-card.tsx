import Link from "next/link";
import { BadgeIndianRupeeIcon, BriefcaseBusinessIcon, MapPinIcon, StarIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { EMPLOYMENT_TYPE_LABELS, WORK_MODE_LABELS } from "@/config/options";
import type { PublicJob } from "@/lib/job-dto";
import { cn } from "@/lib/utils";
import { CompanyLogo } from "./company-logo";
import { PostedDate } from "./posted-date";
import { ShareButton } from "./share-button";

const MAX_SKILLS = 5;

export function JobCard({ job, className }: { job: PublicJob; className?: string }) {
  const posted = job.originalPostedAt ?? job.postedAt;
  const extraSkills = job.skills.length - MAX_SKILLS;
  const href = `/jobs/${job.slug}`;
  return (
    <article className={cn("group relative flex min-w-0 flex-col gap-4 rounded-2xl border bg-card p-4 transition-colors hover:border-brand/60 sm:p-5", className)}>
      <div className="flex items-start gap-3">
        <CompanyLogo name={job.company.name} logoUrl={job.company.logoUrl} />
        <div className="min-w-0 flex-1">
          <h3 className="text-base leading-snug font-semibold text-balance">
            <Link href={href} className="after:absolute after:inset-0 after:content-[''] hover:underline focus-visible:outline-none">
              {job.title}
            </Link>
          </h3>
          <p className="mt-0.5 truncate text-sm text-muted-foreground">{job.company.name}</p>
        </div>
        {job.isFeatured && (
          <Badge variant="secondary" className="shrink-0 gap-1 bg-brand-soft text-brand-ink">
            <StarIcon className="size-3" aria-hidden="true" /> Featured
          </Badge>
        )}
      </div>

      <ul className="flex flex-wrap gap-x-4 gap-y-1.5 text-sm text-muted-foreground">
        {job.location && (
          <li className="flex items-center gap-1.5"><MapPinIcon className="size-4" aria-hidden="true" />{job.location}</li>
        )}
        {job.experienceText && (
          <li className="flex items-center gap-1.5"><BriefcaseBusinessIcon className="size-4" aria-hidden="true" />{job.experienceText}</li>
        )}
        {job.salaryText && (
          <li className="flex items-center gap-1.5"><BadgeIndianRupeeIcon className="size-4" aria-hidden="true" />{job.salaryText}</li>
        )}
      </ul>

      <div className="flex flex-wrap gap-1.5">
        <Badge variant="outline">{WORK_MODE_LABELS[job.workMode]}</Badge>
        <Badge variant="outline">{EMPLOYMENT_TYPE_LABELS[job.employmentType]}</Badge>
        {job.skills.slice(0, MAX_SKILLS).map((s) => (
          <Badge key={s.slug} variant="secondary">{s.name}</Badge>
        ))}
        {extraSkills > 0 && <Badge variant="secondary">+{extraSkills}</Badge>}
      </div>

      <div className="mt-auto flex items-center justify-between gap-3 border-t pt-3">
        <p className="min-w-0 truncate text-xs text-muted-foreground">
          {posted ? <PostedDate date={posted} prefix="Posted " /> : "Posting date unknown"}
          {job.source && <> · via {job.source.name}</>}
        </p>
        <div className="relative z-10 flex shrink-0 items-center gap-1.5">
          <ShareButton jobId={job.id} path={href} title={`${job.title} at ${job.company.name}`} variant="ghost" size="icon" />
          <Link href={href} className={buttonVariants({ size: "sm" })} aria-label={`View details: ${job.title} at ${job.company.name}`}>
            View Details
          </Link>
        </div>
      </div>
    </article>
  );
}

export function JobCardSkeleton() {
  return (
    <div className="flex flex-col gap-4 rounded-2xl border bg-card p-5" aria-hidden="true">
      <div className="flex gap-3">
        <Skeleton className="size-11 rounded-xl" />
        <div className="flex-1 space-y-2"><Skeleton className="h-4 w-3/4" /><Skeleton className="h-3 w-1/3" /></div>
      </div>
      <Skeleton className="h-3 w-2/3" />
      <div className="flex gap-1.5"><Skeleton className="h-5 w-16" /><Skeleton className="h-5 w-16" /><Skeleton className="h-5 w-14" /></div>
      <Skeleton className="mt-2 h-8 w-full" />
    </div>
  );
}

export function JobListSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div role="status" aria-label="Loading jobs" className="grid grid-cols-1 gap-4 md:grid-cols-2">
      {Array.from({ length: count }, (_, i) => <JobCardSkeleton key={i} />)}
    </div>
  );
}
