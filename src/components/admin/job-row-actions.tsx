"use client";

import Link from "next/link";
import { useTransition } from "react";
import {
  deleteJobAction,
  setJobFeaturedAction,
  setJobStatusAction,
} from "@/app/admin/actions";
import { buttonClass } from "@/components/ui/button";
import type { Job } from "@/types/job";

export function JobRowActions({ job }: { job: Pick<Job, "id" | "title" | "status" | "featured"> }) {
  const [pending, startTransition] = useTransition();
  const published = job.status === "published";

  return (
    <div className="flex flex-wrap items-center gap-2" aria-busy={pending}>
      <Link href={`/admin/jobs/${job.id}/edit`} className={buttonClass("secondary", "sm")}>
        Edit
      </Link>
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          startTransition(() => setJobStatusAction(job.id, published ? "draft" : "published"))
        }
        className={buttonClass("secondary", "sm")}
      >
        {published ? "Unpublish" : "Publish"}
      </button>
      <button
        type="button"
        disabled={pending}
        aria-pressed={job.featured}
        onClick={() => startTransition(() => setJobFeaturedAction(job.id, !job.featured))}
        className={buttonClass("secondary", "sm")}
      >
        {job.featured ? "Unfeature" : "Feature"}
      </button>
      <button
        type="button"
        disabled={pending}
        onClick={() => {
          if (window.confirm(`Delete “${job.title}”? This can't be undone.`))
            startTransition(() => deleteJobAction(job.id));
        }}
        className={buttonClass("danger", "sm")}
      >
        Delete
      </button>
    </div>
  );
}
