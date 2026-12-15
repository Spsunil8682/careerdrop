import Link from "next/link";
import { Suspense } from "react";
import { JobRowActions } from "@/components/admin/job-row-actions";
import { Badge } from "@/components/ui/badge";
import { buttonClass } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PlusIcon } from "@/components/ui/icons";
import { categoryLabel, experienceLabel } from "@/lib/constants";
import { sortNewest } from "@/lib/job-query";
import { formatDate } from "@/lib/utils";
import { getAllJobs } from "@/server/job-store";

export default function AdminPage() {
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-slate-900">Manage jobs</h1>
          <p className="mt-1 text-slate-600">Add, edit, publish and remove job listings.</p>
        </div>
        <Link href="/admin/jobs/new" className={buttonClass("primary", "md")}>
          <PlusIcon /> Add job
        </Link>
      </div>
      <Suspense fallback={<div role="status" aria-label="Loading jobs" className="mt-8 h-96 animate-pulse rounded-2xl bg-slate-200" />}>
        <JobTable />
      </Suspense>
    </>
  );
}

async function JobTable() {
  const jobs = sortNewest(await getAllJobs());
  const published = jobs.filter((job) => job.status === "published").length;
  const stats = [
    { label: "Total", value: jobs.length },
    { label: "Published", value: published },
    { label: "Drafts", value: jobs.length - published },
    { label: "Featured", value: jobs.filter((job) => job.featured).length },
  ];

  if (jobs.length === 0) {
    return (
      <div className="mt-8">
        <EmptyState
          title="No jobs yet"
          description="Add your first job to see it listed here."
          action={
            <Link href="/admin/jobs/new" className={buttonClass("primary", "md")}>
              <PlusIcon /> Add job
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <>
      <dl className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {stats.map((stat) => (
          <div key={stat.label} className="rounded-xl border border-slate-200 bg-white px-4 py-3">
            <dt className="text-sm text-slate-600">{stat.label}</dt>
            <dd className="text-2xl font-semibold text-slate-900">{stat.value}</dd>
          </div>
        ))}
      </dl>

      <ul className="mt-6 divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white">
        {jobs.map((job) => (
          <li key={job.id} className="flex flex-col gap-3 p-4 sm:p-5 lg:flex-row lg:items-center lg:justify-between">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                {job.status === "published" ? (
                  <Link href={`/jobs/${job.slug}`} className="font-semibold text-slate-900 hover:text-brand-700 hover:underline">
                    {job.title}
                  </Link>
                ) : (
                  <span className="font-semibold text-slate-900">{job.title}</span>
                )}
                <Badge tone={job.status === "published" ? "brand" : "neutral"}>
                  {job.status === "published" ? "Published" : "Draft"}
                </Badge>
                {job.featured && <Badge tone="amber">Featured</Badge>}
              </div>
              <p className="mt-1 text-sm text-slate-600">
                {job.company.name} · {job.location} · {categoryLabel(job.category)} ·{" "}
                {experienceLabel(job.experience)} · Posted {formatDate(job.postedAt)}
              </p>
            </div>
            <JobRowActions job={{ id: job.id, title: job.title, status: job.status, featured: job.featured }} />
          </li>
        ))}
      </ul>
    </>
  );
}
