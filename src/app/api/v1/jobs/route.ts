import { apiJobFull, apiJobSummary } from "@/lib/api-response";
import { handleApi } from "@/lib/api-handler";
import * as jobRepo from "@/repositories/job.repository";
import * as jobs from "@/services/job.service";
import { requireScope } from "@/services/apikey.service";
import { apiCreateJobSchema, apiListQuerySchema } from "@/validators/api";

/** GET /api/v1/jobs: list jobs (any status), newest first. */
export function GET(request: Request) {
  return handleApi(request, { scope: "jobs:read" }, async ({ url }) => {
    const q = apiListQuerySchema.parse(Object.fromEntries(url.searchParams));
    const result = await jobRepo.listAdmin({ q: q.q, status: q.status, page: q.page, pageSize: q.pageSize });
    return { status: 200, body: { data: result.items.map(apiJobSummary), page: result.page, pageSize: result.pageSize, total: result.total, totalPages: result.totalPages } };
  });
}

/** POST /api/v1/jobs: create a job as a draft, or publish it straight away with `"action": "publish"`. */
export function POST(request: Request) {
  return handleApi(request, { scope: "jobs:write", idempotent: true }, async ({ key, actor, requestId, body }) => {
    const { action, confirmNotDuplicate, ...payload } = apiCreateJobSchema.parse(body);
    // Going live needs its own permission, so a write-only key can only ever create drafts.
    if (action === "publish") requireScope(key, "jobs:publish");
    const job = await jobs.createJob(payload, { actor, requestId }, { publish: action === "publish", confirmNotDuplicate });
    return { status: 201, body: { data: apiJobFull(job) }, headers: { Location: `/api/v1/jobs/${job.id}` } };
  });
}
