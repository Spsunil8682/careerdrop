import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ApplyPanel } from "@/features/jobs/components/apply-panel";
import { JobCard } from "@/features/jobs/components/job-card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { EMPLOYMENT_TYPE_LABELS, WORK_MODE_LABELS } from "@/config/options";
import { requireAdmin } from "@/lib/admin-guard";
import { toPublicJobDetail } from "@/lib/job-dto";
import { jobPostingEligibility } from "@/lib/seo";
import * as jobRepo from "@/repositories/job.repository";

export const metadata: Metadata = { title: "Preview job" };

async function Content({ params }: { params: PageProps<"/admin/jobs/[id]/preview">["params"] }) {
  await requireAdmin();
  const { id } = await params;
  const row = await jobRepo.findByIdFull(id);
  if (!row) notFound();
  const job = toPublicJobDetail({ ...row, skills: row.skills } as Parameters<typeof toPublicJobDetail>[0]);
  const hidden = row.applicationMethods.length - job.applicationMethods.length;
  const eligibility = jobPostingEligibility(job);
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Preview</h1>
        <Link href={`/admin/jobs/${id}`} className="text-sm underline">Back to editing</Link>
      </div>
      <Alert><AlertDescription>This is what visitors see (status: {row.status.toLowerCase()}). {hidden > 0 && <strong>{hidden} contact method{hidden === 1 ? " is" : "s are"} hidden because not confirmed as shared publicly. </strong>}Search-result rich data: {eligibility.eligible ? "eligible" : `not eligible (${eligibility.reason})`}.</AlertDescription></Alert>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_22rem]">
        <div className="space-y-5">
          <JobCard job={job} />
          <div className="rounded-2xl border bg-card p-5">
            <div className="mb-3 flex flex-wrap gap-1.5"><Badge variant="outline">{WORK_MODE_LABELS[job.workMode]}</Badge><Badge variant="outline">{EMPLOYMENT_TYPE_LABELS[job.employmentType]}</Badge></div>
            <h2 className="mb-2 text-lg font-semibold">Job description</h2>
            <div className="space-y-3 text-sm">{job.description.split(/\n{2,}/).map((p, i) => <p key={i} className="whitespace-pre-line">{p}</p>)}</div>
            {job.responsibilities.length > 0 && <><h2 className="mt-5 mb-2 text-lg font-semibold">Responsibilities</h2><ul className="list-disc space-y-1 pl-5 text-sm">{job.responsibilities.map((r, i) => <li key={i}>{r}</li>)}</ul></>}
            {job.qualifications.length > 0 && <><h2 className="mt-5 mb-2 text-lg font-semibold">Qualifications</h2><ul className="list-disc space-y-1 pl-5 text-sm">{job.qualifications.map((r, i) => <li key={i}>{r}</li>)}</ul></>}
          </div>
        </div>
        <aside><ApplyPanel methods={job.applicationMethods} job={{ title: job.title, company: job.company.name }} closed={false} instructions={job.applicationInstructions} /></aside>
      </div>
    </div>
  );
}

export default function PreviewPage({ params }: PageProps<"/admin/jobs/[id]/preview">) {
  return <Suspense fallback={<div className="h-96 animate-pulse rounded-xl bg-muted/40" />}><Content params={params} /></Suspense>;
}
