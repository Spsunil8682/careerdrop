import { AppError } from "@/lib/errors";
import { apiJobFull } from "@/lib/api-response";
import { handleApi } from "@/lib/api-handler";
import * as jobs from "@/services/job.service";
import * as jobRepo from "@/repositories/job.repository";

/** POST /api/v1/jobs/{id}/publish: makes a draft (or expired) job live, if it passes the publish checks. Safe to repeat. */
export function POST(request: Request, ctx: RouteContext<"/api/v1/jobs/[id]/publish">) {
  return handleApi(request, { scope: "jobs:publish", idempotent: true }, async ({ actor, requestId }) => {
    const id = (await ctx.params).id;
    const result = await jobs.publishJob(id, { actor, requestId });
    const job = await jobRepo.findByIdFull(id);
    if (!job) throw new AppError("NOT_FOUND", "Job not found.");
    return { status: 200, body: { data: apiJobFull(job), changed: result.changed } };
  });
}
