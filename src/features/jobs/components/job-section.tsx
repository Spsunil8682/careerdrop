import Link from "next/link";
import { ArrowRightIcon } from "lucide-react";
import type { PublicJob } from "@/lib/job-dto";
import { JobCard } from "./job-card";

export function JobSection({ title, description, href, linkLabel = "View all", jobs, id }: { title: string; description?: string; href: string; linkLabel?: string; jobs: PublicJob[]; id: string }) {
  if (jobs.length === 0) return null;
  return (
    <section aria-labelledby={id} className="space-y-5">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h2 id={id} className="text-xl font-semibold sm:text-2xl">{title}</h2>
          {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
        </div>
        <Link href={href} className="inline-flex shrink-0 items-center gap-1 text-sm font-medium text-brand-ink hover:underline">{linkLabel} <ArrowRightIcon className="size-4" aria-hidden="true" /></Link>
      </div>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">{jobs.map((j) => <JobCard key={j.id} job={j} />)}</div>
    </section>
  );
}
