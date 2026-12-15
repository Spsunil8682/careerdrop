import { AppError } from "@/lib/errors";
import { apiJobFull } from "@/lib/api-response";
import { handleApi } from "@/lib/api-handler";
import * as jobRepo from "@/repositories/job.repository";
import * as jobs from "@/services/job.service";
import { apiPatchSchema } from "@/validators/api";

const idParam = (id: string) => {
  if (!/^[A-Za-z0-9_-]{1,40}$/.test(id)) throw new AppError("NOT_FOUND", "Job not found.");
  return id;
};

/** GET /api/v1/jobs/{id} */
export function GET(request: Request, ctx: RouteContext<"/api/v1/jobs/[id]">) {
  return handleApi(request, { scope: "jobs:read" }, async () => {
    const job = await jobRepo.findByIdFull(idParam((await ctx.params).id));
    if (!job) throw new AppError("NOT_FOUND", "Job not found.");
    return { status: 200, body: { data: apiJobFull(job) } };
  });
}

/**
 * PATCH /api/v1/jobs/{id}: change only the fields you send. Arrays you send (skills,
 * applicationMethods, …) replace the stored list. Send `null` to clear an optional field.
 */
export function PATCH(request: Request, ctx: RouteContext<"/api/v1/jobs/[id]">) {
  return handleApi(request, { scope: "jobs:write", idempotent: true }, async ({ actor, requestId, body }) => {
    const id = idParam((await ctx.params).id);
    const patch = apiPatchSchema.parse(body ?? {});
    const confirm = (body as { confirmNotDuplicate?: unknown } | undefined)?.confirmNotDuplicate === true;
    const job = await jobs.updateJob(id, patch, { actor, requestId }, { confirmNotDuplicate: confirm });
    return { status: 200, body: { data: apiJobFull(job) } };
  });
}
