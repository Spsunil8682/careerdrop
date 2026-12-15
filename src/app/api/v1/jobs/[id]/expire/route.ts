import { AppError } from "@/lib/errors";
import { apiJobFull } from "@/lib/api-response";
import { handleApi } from "@/lib/api-handler";
import * as jobs from "@/services/job.service";
import * as jobRepo from "@/repositories/job.repository";
import { apiExpireSchema } from "@/validators/api";

/** POST /api/v1/jobs/{id}/expire: marks a live job as expired (no longer accepting applications). */
export function POST(request: Request, ctx: RouteContext<"/api/v1/jobs/[id]/expire">) {
  return handleApi(request, { scope: "jobs:expire", idempotent: true }, async ({ actor, requestId, body }) => {
    const id = (await ctx.params).id;
    const { reason } = apiExpireSchema.parse(body ?? {});
    const result = await jobs.expireJob(id, { actor, requestId }, reason);
    const job = await jobRepo.findByIdFull(id);
    if (!job) throw new AppError("NOT_FOUND", "Job not found.");
    return { status: 200, body: { data: apiJobFull(job), changed: result.changed } };
  });
}
