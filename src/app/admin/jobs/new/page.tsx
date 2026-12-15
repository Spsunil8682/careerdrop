import type { Metadata } from "next";
import { FormPage } from "@/components/admin/form-page";
import { JobForm } from "@/components/admin/job-form";
import { EMPTY_JOB_FORM } from "@/lib/job-form";

export const metadata: Metadata = { title: "Add job" };

export default function NewJobPage() {
  return (
    <FormPage title="Add a job">
      <JobForm jobId={null} initialValues={EMPTY_JOB_FORM} />
    </FormPage>
  );
}
