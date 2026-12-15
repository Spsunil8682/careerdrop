import { z } from "zod";
import { JOB_STATUSES } from "@/config/options";
import { jobObject, jobPatchSchema, refineJob } from "./job";

const action = z.enum(["draft", "publish"]).default("draft");

/** Create request: a job plus what to do with it. `draft` (default) saves hidden; `publish` goes live if it passes the checks. */
export const apiCreateJobSchema = refineJob(
  jobObject.extend({
    action,
    confirmNotDuplicate: z.boolean().optional(),
  }),
);
export type ApiCreateJob = z.infer<typeof apiCreateJobSchema>;

export const apiBulkSchema = z.object({
  jobs: z.array(z.unknown()).min(1, "Send at least one job").max(25, "Send at most 25 jobs per request"),
});

export const apiPatchSchema = jobPatchSchema;

export const apiDuplicateCheckSchema = z.object({
  title: z.string().trim().min(3).max(160),
  company: z.object({ name: z.string().trim().min(2).max(120) }),
  city: z.string().trim().max(80).nullish(),
  workMode: jobObject.shape.workMode.default("ONSITE"),
  sourceUrl: z.string().trim().max(2000).nullish(),
});

export const apiListQuerySchema = z.object({
  status: z.enum(JOB_STATUSES).optional(),
  q: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
});

export const apiExpireSchema = z.object({ reason: z.string().trim().max(300).optional() }).default({});

export const apiPublishSchema = z.object({}).default({});
