import { z } from "zod";
import { apiJobFull } from "@/lib/api-response";
import { handleApi } from "@/lib/api-handler";
import { fieldErrors } from "@/validators/common";
import * as jobs from "@/services/job.service";
import { requireScope } from "@/services/apikey.service";
import { apiBulkSchema, apiCreateJobSchema } from "@/validators/api";

/**
 * POST /api/v1/jobs/bulk: up to 25 jobs. Each item succeeds or fails on its own, so one bad
 * item never blocks the rest. The response lists a result per item, in request order.
 */
export function POST(request: Request) {
  return handleApi(request, { scope: "jobs:write", idempotent: true }, async ({ key, actor, requestId, body }) => {
    const { jobs: raw } = apiBulkSchema.parse(body);
    type Item = { index: number; status: "created" | "failed"; data?: ReturnType<typeof apiJobFull>; error?: { code: string; message: string; details?: unknown } };
    const results: Item[] = new Array(raw.length);
    const valid: { index: number; payload: Omit<z.infer<typeof apiCreateJobSchema>, "action" | "confirmNotDuplicate">; publish: boolean; confirm?: boolean }[] = [];

    raw.forEach((entry, index) => {
      const parsed = apiCreateJobSchema.safeParse(entry);
      if (!parsed.success) {
        results[index] = { index, status: "failed", error: { code: "VALIDATION_ERROR", message: "This job is invalid.", details: { fields: fieldErrors(parsed.error) } } };
        return;
      }
      const { action, confirmNotDuplicate, ...payload } = parsed.data;
      valid.push({ index, payload, publish: action === "publish", confirm: confirmNotDuplicate });
    });
    if (valid.some((v) => v.publish)) requireScope(key, "jobs:publish");

    const created = await jobs.bulkCreateJobs(valid.map((v) => ({ payload: v.payload, publish: v.publish, confirmNotDuplicate: v.confirm })), { actor, requestId });
    for (const r of created) {
      const index = valid[r.index]!.index;
      results[index] = r.status === "created" ? { index, status: "created", data: apiJobFull(r.job) } : { index, status: "failed", error: r.error };
    }
    const createdCount = results.filter((r) => r.status === "created").length;
    return { status: 200, body: { summary: { total: results.length, created: createdCount, failed: results.length - createdCount }, results } };
  });
}
