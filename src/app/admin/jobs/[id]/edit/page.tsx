import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { FormPage, FormSkeleton } from "@/components/admin/form-page";
import { JobForm } from "@/components/admin/job-form";
import { jobToFormValues } from "@/lib/job-form";
import { getJobById } from "@/server/job-store";

type Props = PageProps<"/admin/jobs/[id]/edit">;

export const metadata: Metadata = { title: "Edit job" };

export default function EditJobPage({ params }: Props) {
  return (
    <FormPage title="Edit job">
      <Suspense fallback={<FormSkeleton />}>
        <EditJobForm params={params} />
      </Suspense>
    </FormPage>
  );
}

async function EditJobForm({ params }: Pick<Props, "params">) {
  const { id } = await params;
  const job = await getJobById(id);
  if (!job) notFound();
  return <JobForm jobId={job.id} initialValues={jobToFormValues(job)} />;
}
