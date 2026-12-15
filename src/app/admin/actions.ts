"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import {
  readJobForm,
  validateJobForm,
  type JobFormErrors,
  type JobFormValues,
} from "@/lib/job-form";
import * as store from "@/server/job-store";
import type { JobStatus } from "@/types/job";

// NOTE: these actions are not behind authentication yet. Add an auth check at
// the top of each one before deploying the admin area anywhere public.

export interface JobFormState {
  values: JobFormValues;
  errors: JobFormErrors;
  /** Counts failed saves; the form re-mounts its fields with `values` each time. */
  attempt: number;
  /** Shown when saving fails for a reason unrelated to the fields. */
  message?: string;
}

/**
 * Creates a job, or updates one when the form carries a `jobId` field.
 * The pressed button decides publish vs. draft.
 *
 * The id travels as a hidden field rather than `saveJobAction.bind(null, id)`:
 * a freshly bound action on every render makes the no-JavaScript form
 * re-render suspend forever after a validation error.
 */
export async function saveJobAction(
  prev: JobFormState,
  formData: FormData,
): Promise<JobFormState> {
  const rawId = formData.get("jobId");
  const jobId = typeof rawId === "string" && rawId ? rawId : null;
  const values = readJobForm(formData);
  const status: JobStatus = formData.get("intent") === "draft" ? "draft" : "published";
  const result = validateJobForm(values, status);
  const attempt = prev.attempt + 1;
  if (!result.ok) return { values, errors: result.errors, attempt };

  if (jobId) {
    const updated = await store.updateJob(jobId, result.input);
    if (!updated)
      return {
        values,
        errors: {},
        attempt,
        message: "This job was deleted while you were editing it. Go back to the job list.",
      };
  } else {
    await store.createJob(result.input);
  }
  redirect("/admin");
}

export async function setJobStatusAction(id: string, status: JobStatus): Promise<void> {
  await store.updateJob(id, { status });
  refresh();
}

export async function setJobFeaturedAction(id: string, featured: boolean): Promise<void> {
  await store.updateJob(id, { featured });
  refresh();
}

export async function deleteJobAction(id: string): Promise<void> {
  await store.deleteJob(id);
  refresh();
}
