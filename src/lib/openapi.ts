import { apiInterviewSchema } from "@/validators/interview";
import { z } from "zod";
import { API_SCOPES, JOB_STATUSES } from "@/config/options";
import { SITE, siteUrl } from "@/config/site";
import { apiBulkSchema, apiCreateJobSchema, apiDuplicateCheckSchema, apiExpireSchema, apiPatchSchema } from "@/validators/api";

type Json = Record<string, unknown>;

/** Request schemas are generated from the same Zod schemas the API validates with, so the spec can't drift. */
function schemaOf(schema: z.ZodType): Json {
  const out = z.toJSONSchema(schema, { io: "input", unrepresentable: "any", target: "draft-2020-12" }) as Json;
  delete out.$schema;
  return out;
}

const idParam = { name: "id", in: "path", required: true, description: "The job id returned when the job was created.", schema: { type: "string" } };
const idempotencyHeader = {
  name: "Idempotency-Key", in: "header", required: false,
  description: "Optional unique string (8-128 chars). Retrying with the same key and body returns the original result instead of creating a second job.",
  schema: { type: "string", minLength: 8, maxLength: 128 },
};

const ref = (name: string) => ({ $ref: `#/components/schemas/${name}` });
const json = (schema: Json) => ({ "application/json": { schema } });
const errorResponses = (...codes: number[]) =>
  Object.fromEntries(codes.map((c) => [String(c), { description: ERROR_TEXT[c] ?? "Error", content: json(ref("Error")) }]));
const ERROR_TEXT: Record<number, string> = {
  400: "Malformed request.", 401: "Missing or invalid API key.", 403: "The API key lacks the required permission.", 404: "Job not found.",
  409: "Duplicate job, invalid state, or request in progress.", 413: "Body too large.", 422: "Validation failed, or the job can't be published yet.", 429: "Rate limit exceeded.",
};

export function buildOpenApiSpec(serverUrl: string = siteUrl()): Json {
  const jobResponse: Json = {
    type: "object",
    description: "A job as stored. Fields that are unknown are null.",
    properties: {
      id: { type: "string" }, slug: { type: "string" },
      status: { type: "string", enum: [...JOB_STATUSES] },
      publicUrl: { type: ["string", "null"], description: "Public page URL. Null until the job is published." },
      title: { type: "string" },
      company: { type: "object", properties: { name: { type: "string" }, websiteUrl: { type: ["string", "null"] }, logoUrl: { type: ["string", "null"] } } },
      categorySlug: { type: ["string", "null"] }, sourceSlug: { type: ["string", "null"] },
      description: { type: "string" }, responsibilities: { type: "array", items: { type: "string" } }, qualifications: { type: "array", items: { type: "string" } },
      skills: { type: "array", items: { type: "string" } },
      applicationInstructions: { type: ["string", "null"] },
      experienceMin: { type: ["integer", "null"] }, experienceMax: { type: ["integer", "null"] },
      salaryMin: { type: ["integer", "null"] }, salaryMax: { type: ["integer", "null"] }, salaryCurrency: { type: ["string", "null"] }, salaryPeriod: { type: ["string", "null"] },
      location: { type: ["string", "null"] }, city: { type: ["string", "null"] }, state: { type: ["string", "null"] }, country: { type: ["string", "null"] },
      workMode: { type: "string" }, employmentType: { type: "string" },
      sourceUrl: { type: ["string", "null"] }, originalPostedAt: { type: ["string", "null"], format: "date-time" }, expiresAt: { type: ["string", "null"], format: "date-time" },
      isFeatured: { type: "boolean" }, publishedAt: { type: ["string", "null"], format: "date-time" },
      createdAt: { type: "string", format: "date-time" }, updatedAt: { type: "string", format: "date-time" },
      applicationMethods: {
        type: "array",
        items: {
          type: "object",
          properties: {
            type: { type: "string", enum: ["EXTERNAL_LINK", "EMAIL", "PHONE"] }, url: { type: ["string", "null"] }, label: { type: ["string", "null"] }, email: { type: ["string", "null"] }, phone: { type: ["string", "null"] },
            whatsappAuthorized: { type: "boolean" }, publicContactVerified: { type: "boolean" }, visibleToPublic: { type: "boolean" },
          },
        },
      },
    },
  };
  const jobSummary: Json = { type: "object", properties: { id: { type: "string" }, slug: { type: "string" }, status: { type: "string", enum: [...JOB_STATUSES] }, publicUrl: { type: ["string", "null"] }, title: { type: "string" }, company: { type: "string" }, categorySlug: { type: ["string", "null"] }, location: { type: ["string", "null"] }, updatedAt: { type: "string", format: "date-time" } } };
  const single = (desc: string) => ({ description: desc, content: json({ type: "object", properties: { data: ref("Job") } }) });

  return {
    openapi: "3.1.0",
    info: {
      title: `${SITE.name} Publishing API`,
      version: "1.0.0",
      description: "Create, review and publish tech job listings on CareerDrop. Use `check-duplicate` before creating, create jobs as drafts, then publish. Unknown details must be left null; never invent values.",
    },
    servers: [{ url: serverUrl }],
    security: [{ ApiKey: [] }],
    paths: {
      "/api/v1/meta": {
        get: { operationId: "getMeta", summary: "List valid categories, sources and enum values", description: "Call first to learn the valid categorySlug and sourceSlug values.", responses: { "200": { description: "Reference data", content: json({ type: "object", properties: { categories: { type: "array", items: { type: "object", properties: { slug: { type: "string" }, name: { type: "string" } } } }, sources: { type: "array", items: { type: "object", properties: { slug: { type: "string" }, name: { type: "string" } } } } } }) }, ...errorResponses(401, 403, 429) } },
      },
      "/api/v1/jobs": {
        get: {
          operationId: "listJobs", summary: "List jobs", description: "Lists jobs of any status, newest first. Needs jobs:read.",
          parameters: [
            { name: "status", in: "query", schema: { type: "string", enum: [...JOB_STATUSES] } },
            { name: "q", in: "query", description: "Search title or company.", schema: { type: "string", maxLength: 100 } },
            { name: "page", in: "query", schema: { type: "integer", minimum: 1, default: 1 } },
            { name: "pageSize", in: "query", schema: { type: "integer", minimum: 1, maximum: 100, default: 25 } },
          ],
          responses: { "200": { description: "A page of jobs", content: json({ type: "object", properties: { data: { type: "array", items: ref("JobSummary") }, page: { type: "integer" }, pageSize: { type: "integer" }, total: { type: "integer" }, totalPages: { type: "integer" } } }) }, ...errorResponses(401, 403, 422, 429) },
        },
        post: {
          operationId: "createJob", summary: "Create a job (draft or published)", description: "Saves a job. action=draft (default) keeps it hidden; action=publish also needs jobs:publish and goes live if complete. Returns id, status and publicUrl. Needs jobs:write.",
          parameters: [idempotencyHeader],
          requestBody: { required: true, content: json(ref("JobInput")) },
          responses: { "201": single("Created"), ...errorResponses(401, 403, 409, 413, 422, 429) },
        },
      },
      "/api/v1/interviews": {
        post: {
          operationId: "submitInterview", summary: "Submit an interview for admin review",
          description: "Needs jobs:write. Always pending. Anonymous by default, with name and LinkedIn discarded.",
          parameters: [idempotencyHeader],
          requestBody: { required: true, content: json(schemaOf(apiInterviewSchema)) },
          responses: { "201": { description: "Pending review", content: json({ type: "object", properties: { data: { type: "object", properties: { id: { type: "string" }, status: { const: "PENDING" } } } } }) }, ...errorResponses(401, 403, 409, 413, 422, 429) },
        },
      },
      "/api/v1/jobs/bulk": {
        post: {
          operationId: "bulkCreateJobs", summary: "Create up to 25 jobs", description: "Each job succeeds or fails independently; results are in request order. Needs jobs:write (and jobs:publish for action=publish).",
          parameters: [idempotencyHeader],
          requestBody: { required: true, content: json(ref("BulkInput")) },
          responses: { "200": { description: "Per-item results", content: json({ type: "object", properties: { summary: { type: "object", properties: { total: { type: "integer" }, created: { type: "integer" }, failed: { type: "integer" } } }, results: { type: "array", items: { type: "object", properties: { index: { type: "integer" }, status: { type: "string", enum: ["created", "failed"] }, data: ref("Job"), error: { type: "object" } } } } } }) }, ...errorResponses(401, 403, 413, 422, 429) },
        },
      },
      "/api/v1/jobs/check-duplicate": {
        post: {
          operationId: "checkDuplicate", summary: "Check whether a job already exists", description: "Nothing is saved. exact matches block creation; possible matches need confirmNotDuplicate. Needs jobs:read.",
          requestBody: { required: true, content: json(ref("DuplicateCheckInput")) },
          responses: { "200": { description: "Matches", content: json({ type: "object", properties: { isDuplicate: { type: "boolean" }, hasPossibleDuplicates: { type: "boolean" }, matches: { type: "array", items: { type: "object", properties: { id: { type: "string" }, title: { type: "string" }, company: { type: "string" }, status: { type: "string" }, level: { type: "string", enum: ["exact", "possible"] } } } } } }) }, ...errorResponses(401, 403, 422, 429) },
        },
      },
      "/api/v1/jobs/{id}": {
        get: { operationId: "getJob", summary: "Get one job", description: "Needs jobs:read.", parameters: [idParam], responses: { "200": single("The job"), ...errorResponses(401, 403, 404, 429) } },
        patch: {
          operationId: "updateJob", summary: "Update a job", description: "Send only the fields to change. Arrays you send replace the stored list; null clears an optional field. Needs jobs:write.",
          parameters: [idParam, idempotencyHeader], requestBody: { required: true, content: json(ref("JobPatch")) },
          responses: { "200": single("Updated"), ...errorResponses(401, 403, 404, 409, 422, 429) },
        },
      },
      "/api/v1/jobs/{id}/publish": {
        post: { operationId: "publishJob", summary: "Publish a job", description: "Makes a draft or expired job live if it has a title, company, description (80+ chars), category and a public way to apply. Needs jobs:publish.", parameters: [idParam, idempotencyHeader], responses: { "200": single("Published (or already published)"), ...errorResponses(401, 403, 404, 409, 422, 429) } },
      },
      "/api/v1/jobs/{id}/expire": {
        post: {
          operationId: "expireJob", summary: "Mark a job as expired", description: "Use when a job is closed or filled. Needs jobs:expire.",
          parameters: [idParam, idempotencyHeader], requestBody: { required: false, content: json(ref("ExpireInput")) },
          responses: { "200": single("Expired"), ...errorResponses(401, 403, 404, 409, 429) },
        },
      },
    },
    components: {
      securitySchemes: { ApiKey: { type: "http", scheme: "bearer", description: `API key from the admin dashboard. Scopes: ${API_SCOPES.join(", ")}.` } },
      schemas: {
        JobInput: schemaOf(apiCreateJobSchema),
        JobPatch: schemaOf(apiPatchSchema),
        BulkInput: { ...schemaOf(apiBulkSchema), properties: { jobs: { type: "array", minItems: 1, maxItems: 25, items: ref("JobInput") } }, required: ["jobs"] },
        DuplicateCheckInput: schemaOf(apiDuplicateCheckSchema),
        ExpireInput: schemaOf(apiExpireSchema),
        Job: jobResponse,
        JobSummary: jobSummary,
        Error: {
          type: "object",
          required: ["error"],
          properties: { error: { type: "object", required: ["code", "message", "requestId"], properties: { code: { type: "string", examples: ["VALIDATION_ERROR", "DUPLICATE_JOB", "POSSIBLE_DUPLICATE", "NOT_PUBLISHABLE", "RATE_LIMITED"] }, message: { type: "string" }, details: { type: "object" }, requestId: { type: "string" } } } },
        },
      },
    },
  };
}
