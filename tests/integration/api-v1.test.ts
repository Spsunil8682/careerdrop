import { POST as submitInterview } from "@/app/api/v1/interviews/route";
import { beforeEach, describe, expect, it } from "vitest";
import { POST as bulkPost } from "@/app/api/v1/jobs/bulk/route";
import { POST as checkDuplicate } from "@/app/api/v1/jobs/check-duplicate/route";
import { GET as getJob, PATCH as patchJob } from "@/app/api/v1/jobs/[id]/route";
import { POST as expireJob } from "@/app/api/v1/jobs/[id]/expire/route";
import { POST as publishJob } from "@/app/api/v1/jobs/[id]/publish/route";
import { GET as listJobs, POST as createJob } from "@/app/api/v1/jobs/route";
import { GET as getMeta } from "@/app/api/v1/meta/route";
import { db } from "@/lib/db";
import { buildOpenApiSpec } from "@/lib/openapi";
import { createKey } from "@/services/apikey.service";
import type { ApiScope } from "@/config/options";
import { resetDatabase } from "../helpers/db";

let adminId = "";
const ALL: ApiScope[] = ["jobs:read", "jobs:write", "jobs:publish", "jobs:expire"];

async function makeKey(scopes: ApiScope[] = ALL, rateLimitPerMinute = 100) {
  const { key } = await createKey({ name: "test", scopes, rateLimitPerMinute }, { type: "ADMIN", id: adminId, label: "admin@test.local" });
  return key;
}

function req(method: string, path: string, key: string | null, body?: unknown, headers: Record<string, string> = {}) {
  return new Request(`https://careerdrop.test${path}`, {
    method,
    headers: { "content-type": "application/json", ...(key ? { authorization: `Bearer ${key}` } : {}), "x-forwarded-for": "203.0.113.9", ...headers },
    body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
  });
}
// The handlers only read `params`, so a minimal context is enough (the full RouteContext type is route-specific).
const idCtx = (id: string) => ({ params: Promise.resolve({ id }) }) as never;

const job = (over: Record<string, unknown> = {}) => ({
  title: "Backend Engineer",
  company: { name: "Kite Payments" },
  categorySlug: "backend-development",
  description: "Build and run payment APIs in Node.js and PostgreSQL for millions of users, working closely with product and design teams every week.",
  skills: ["Node.js", "PostgreSQL"],
  workMode: "HYBRID",
  employmentType: "FULL_TIME",
  city: "Pune",
  country: "IN",
  location: "Pune, India",
  applicationMethods: [{ type: "EXTERNAL_LINK", url: "https://careers.kite.example/backend" }],
  ...over,
});

beforeEach(async () => {
  await resetDatabase();
  adminId = (await db.admin.create({ data: { email: "admin@test.local", passwordHash: "x" } })).id;
});

describe("authentication and scopes", () => {
  it("rejects a missing or wrong key with a structured 401", async () => {
    for (const key of [null, "cd_live_not-a-real-key"]) {
      const res = await listJobs(req("GET", "/api/v1/jobs", key));
      expect(res.status).toBe(401);
      expect(res.headers.get("www-authenticate")).toContain("Bearer");
      const body = await res.json();
      expect(body.error).toMatchObject({ code: "UNAUTHORIZED" });
      expect(body.error.requestId).toBeTruthy();
      expect(res.headers.get("x-request-id")).toBe(body.error.requestId);
    }
  });

  it("rejects a revoked key and an expired key", async () => {
    const key = await makeKey();
    await db.apiKey.updateMany({ data: { revokedAt: new Date() } });
    expect((await listJobs(req("GET", "/api/v1/jobs", key))).status).toBe(401);
    const key2 = await makeKey();
    await db.apiKey.updateMany({ where: { revokedAt: null }, data: { expiresAt: new Date(Date.now() - 1000) } });
    expect((await listJobs(req("GET", "/api/v1/jobs", key2))).status).toBe(401);
  });

  it("enforces scopes per endpoint", async () => {
    const readOnly = await makeKey(["jobs:read"]);
    const res = await createJob(req("POST", "/api/v1/jobs", readOnly, job()));
    expect(res.status).toBe(403);
    expect((await res.json()).error).toMatchObject({ code: "FORBIDDEN", details: { requiredScope: "jobs:write" } });
    expect((await listJobs(req("GET", "/api/v1/jobs", readOnly))).status).toBe(200);
  });

  it("lets a write-only key save drafts but not publish", async () => {
    const writer = await makeKey(["jobs:write"]);
    const draft = await createJob(req("POST", "/api/v1/jobs", writer, job()));
    expect(draft.status).toBe(201);
    const id = (await draft.json()).data.id;
    const publishAttempt = await createJob(req("POST", "/api/v1/jobs", writer, job({ title: "Another Role", action: "publish" })));
    expect(publishAttempt.status).toBe(403);
    expect((await publishJob(req("POST", `/api/v1/jobs/${id}/publish`, writer), idCtx(id))).status).toBe(403);
    expect(await db.job.count()).toBe(1);
  });
});

describe("creating and publishing", () => {
  it("creates a draft and returns the real id, status and no public URL yet", async () => {
    const key = await makeKey();
    const res = await createJob(req("POST", "/api/v1/jobs", key, job()));
    expect(res.status).toBe(201);
    const { data } = await res.json();
    expect(data).toMatchObject({ status: "DRAFT", publicUrl: null, title: "Backend Engineer", skills: ["Node.js", "PostgreSQL"] });
    expect(res.headers.get("location")).toBe(`/api/v1/jobs/${data.id}`);
    expect(await db.job.findUnique({ where: { id: data.id } })).toMatchObject({ createdVia: "API_KEY", status: "DRAFT" });
  });

  it("publishes in one call and returns the live public URL", async () => {
    const key = await makeKey();
    const res = await createJob(req("POST", "/api/v1/jobs", key, job({ action: "publish" })));
    expect(res.status).toBe(201);
    const { data } = await res.json();
    expect(data.status).toBe("PUBLISHED");
    expect(data.publicUrl).toBe(`https://careerdrop.test/jobs/${data.slug}`);
    expect(data.applicationMethods[0]).toMatchObject({ type: "EXTERNAL_LINK", visibleToPublic: true });
  });

  it("refuses to publish an incomplete job and says why, saving nothing", async () => {
    const key = await makeKey();
    const res = await createJob(req("POST", "/api/v1/jobs", key, job({ action: "publish", description: "Too short", categorySlug: null })));
    expect(res.status).toBe(422);
    const { error } = await res.json();
    expect(error.code).toBe("NOT_PUBLISHABLE");
    expect(error.details.issues.length).toBeGreaterThan(0);
    expect(await db.job.count()).toBe(0);
  });

  it("publishes a draft later, and publishing twice is harmless", async () => {
    const key = await makeKey();
    const id = (await (await createJob(req("POST", "/api/v1/jobs", key, job()))).json()).data.id;
    const first = await (await publishJob(req("POST", `/api/v1/jobs/${id}/publish`, key), idCtx(id))).json();
    expect(first).toMatchObject({ changed: true, data: { status: "PUBLISHED" } });
    const second = await (await publishJob(req("POST", `/api/v1/jobs/${id}/publish`, key), idCtx(id))).json();
    expect(second).toMatchObject({ changed: false, data: { status: "PUBLISHED" } });
  });

  it("does not invent values: unknown fields come back null", async () => {
    const key = await makeKey();
    const { data } = await (await createJob(req("POST", "/api/v1/jobs", key, job()))).json();
    expect(data).toMatchObject({ salaryMin: null, salaryMax: null, experienceMin: null, originalPostedAt: null, expiresAt: null, sourceUrl: null });
  });

  it("keeps an unverified recruiter email hidden from the public", async () => {
    const key = await makeKey();
    const { data } = await (await createJob(req("POST", "/api/v1/jobs", key, job({ applicationMethods: [{ type: "EXTERNAL_LINK", url: "https://careers.kite.example/x" }, { type: "EMAIL", email: "hr@kite.example" }] })))).json();
    const email = data.applicationMethods.find((m: { type: string }) => m.type === "EMAIL");
    expect(email).toMatchObject({ publicContactVerified: false, visibleToPublic: false });
  });
});

describe("validation and errors", () => {
  it("returns per-field validation errors", async () => {
    const key = await makeKey();
    const res = await createJob(req("POST", "/api/v1/jobs", key, job({ title: "x", workMode: "MOON", applicationMethods: [{ type: "EXTERNAL_LINK", url: "http://localhost/admin" }] })));
    expect(res.status).toBe(422);
    const { error } = await res.json();
    expect(error.code).toBe("VALIDATION_ERROR");
    expect(Object.keys(error.details.fields)).toEqual(expect.arrayContaining(["title", "workMode", "applicationMethods.0.url"]));
  });

  it("rejects malformed JSON and oversize bodies", async () => {
    const key = await makeKey();
    const bad = await createJob(req("POST", "/api/v1/jobs", key, "{not json"));
    expect(bad.status).toBe(400);
    expect((await bad.json()).error.code).toBe("BAD_REQUEST");
    const big = await createJob(req("POST", "/api/v1/jobs", key, JSON.stringify({ title: "x".repeat(1_100_000) })));
    expect(big.status).toBe(413);
  });

  it("returns 404 for unknown jobs", async () => {
    const key = await makeKey();
    expect((await getJob(req("GET", "/api/v1/jobs/nope", key), idCtx("nope"))).status).toBe(404);
    expect((await publishJob(req("POST", "/api/v1/jobs/nope/publish", key), idCtx("nope"))).status).toBe(404);
  });
});

describe("duplicates", () => {
  it("blocks an exact duplicate with 409 and points to the existing job", async () => {
    const key = await makeKey();
    const first = (await (await createJob(req("POST", "/api/v1/jobs", key, job()))).json()).data;
    const res = await createJob(req("POST", "/api/v1/jobs", key, job()));
    expect(res.status).toBe(409);
    const { error } = await res.json();
    expect(error.code).toBe("DUPLICATE_JOB");
    expect(error.details.existingJobId).toBe(first.id);
    expect(await db.job.count()).toBe(1);
  });

  it("flags a near-duplicate and accepts it once confirmed", async () => {
    const key = await makeKey();
    await createJob(req("POST", "/api/v1/jobs", key, job({ title: "Senior Backend Engineer Payments" })));
    const similar = job({ title: "Senior Backend Engineer Payments Platform" });
    const blocked = await createJob(req("POST", "/api/v1/jobs", key, similar));
    expect(blocked.status).toBe(409);
    expect((await blocked.json()).error.code).toBe("POSSIBLE_DUPLICATE");
    const ok = await createJob(req("POST", "/api/v1/jobs", key, { ...similar, confirmNotDuplicate: true }));
    expect(ok.status).toBe(201);
  });

  it("check-duplicate reports matches without saving anything", async () => {
    const key = await makeKey(["jobs:read", "jobs:write"]);
    await createJob(req("POST", "/api/v1/jobs", key, job()));
    const res = await checkDuplicate(req("POST", "/api/v1/jobs/check-duplicate", key, { title: "Backend Engineer", company: { name: "Kite Payments" }, city: "Pune", workMode: "HYBRID" }));
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ isDuplicate: true, matches: [{ title: "Backend Engineer", level: "exact" }] });
    const none = await (await checkDuplicate(req("POST", "/api/v1/jobs/check-duplicate", key, { title: "Quantum Chef", company: { name: "Nowhere Ltd" }, workMode: "REMOTE" }))).json();
    expect(none).toMatchObject({ isDuplicate: false, matches: [] });
    expect(await db.job.count()).toBe(1);
  });
});

describe("idempotency", () => {
  it("replays the original response for a retried request instead of creating twice", async () => {
    const key = await makeKey();
    const headers = { "idempotency-key": "retry-key-0001" };
    const first = await createJob(req("POST", "/api/v1/jobs", key, job(), headers));
    const second = await createJob(req("POST", "/api/v1/jobs", key, job(), headers));
    expect(first.status).toBe(201);
    expect(second.status).toBe(201);
    expect(second.headers.get("idempotent-replayed")).toBe("true");
    expect((await second.json()).data.id).toBe((await first.json()).data.id);
    expect(await db.job.count()).toBe(1);
  });

  it("rejects reusing a key with a different body", async () => {
    const key = await makeKey();
    const headers = { "idempotency-key": "retry-key-0002" };
    await createJob(req("POST", "/api/v1/jobs", key, job(), headers));
    const res = await createJob(req("POST", "/api/v1/jobs", key, job({ title: "Different Role" }), headers));
    expect(res.status).toBe(422);
    expect((await res.json()).error.code).toBe("IDEMPOTENCY_KEY_REUSED");
  });

  it("replays a stored failure rather than re-running it, and rejects malformed keys", async () => {
    const key = await makeKey();
    const headers = { "idempotency-key": "retry-key-0003" };
    const bad = job({ title: "x" });
    const a = await createJob(req("POST", "/api/v1/jobs", key, bad, headers));
    const b = await createJob(req("POST", "/api/v1/jobs", key, bad, headers));
    expect([a.status, b.status]).toEqual([422, 422]);
    expect(b.headers.get("idempotent-replayed")).toBe("true");
    const malformed = await createJob(req("POST", "/api/v1/jobs", key, job(), { "idempotency-key": "short" }));
    expect(malformed.status).toBe(400);
  });

  it("scopes keys to the API key that used them", async () => {
    const k1 = await makeKey();
    const k2 = await makeKey();
    const headers = { "idempotency-key": "shared-key-0001" };
    const a = await createJob(req("POST", "/api/v1/jobs", k1, job(), headers));
    const b = await createJob(req("POST", "/api/v1/jobs", k2, job({ title: "Platform Engineer" }), headers));
    expect([a.status, b.status]).toEqual([201, 201]);
  });
});

describe("rate limiting", () => {
  it("returns 429 with Retry-After once a key exceeds its per-minute limit", async () => {
    const key = await makeKey(["jobs:read"], 3);
    const statuses: number[] = [];
    let last: Response | null = null;
    for (let i = 0; i < 5; i++) {
      last = await listJobs(req("GET", "/api/v1/jobs", key));
      statuses.push(last.status);
    }
    expect(statuses).toEqual([200, 200, 200, 429, 429]);
    expect(last!.headers.get("retry-after")).toBeTruthy();
    expect(last!.headers.get("x-ratelimit-limit")).toBe("3");
    expect((await last!.json()).error.code).toBe("RATE_LIMITED");
  });

  it("reports remaining quota on successful responses", async () => {
    const key = await makeKey(["jobs:read"], 10);
    const res = await listJobs(req("GET", "/api/v1/jobs", key));
    expect(res.headers.get("x-ratelimit-remaining")).toBe("9");
  });
});

describe("reading, patching, expiring, listing", () => {
  it("patches only the fields sent and clears fields set to null", async () => {
    const key = await makeKey();
    const { data } = await (await createJob(req("POST", "/api/v1/jobs", key, job({ experienceMin: 2, experienceMax: 4, action: "publish" })))).json();
    const res = await patchJob(req("PATCH", `/api/v1/jobs/${data.id}`, key, { experienceMax: null, skills: ["Go"] }), idCtx(data.id));
    expect(res.status).toBe(200);
    const updated = (await res.json()).data;
    expect(updated).toMatchObject({ title: "Backend Engineer", experienceMin: 2, experienceMax: null, skills: ["Go"], status: "PUBLISHED" });
    const bad = await patchJob(req("PATCH", `/api/v1/jobs/${data.id}`, key, { workMode: "MOON" }), idCtx(data.id));
    expect(bad.status).toBe(422);
  });

  it("expires a live job, and only a live job", async () => {
    const key = await makeKey();
    const live = (await (await createJob(req("POST", "/api/v1/jobs", key, job({ action: "publish" })))).json()).data.id;
    const res = await expireJob(req("POST", `/api/v1/jobs/${live}/expire`, key, { reason: "Position filled" }), idCtx(live));
    expect(res.status).toBe(200);
    expect((await res.json()).data.status).toBe("EXPIRED");
    const draft = (await (await createJob(req("POST", "/api/v1/jobs", key, job({ title: "Data Engineer" })))).json()).data.id;
    expect((await expireJob(req("POST", `/api/v1/jobs/${draft}/expire`, key, {}), idCtx(draft))).status).toBe(409);
  });

  it("lists with filters and pagination", async () => {
    const key = await makeKey();
    for (const [i, t] of ["Role A", "Role B", "Role C"].entries()) await createJob(req("POST", "/api/v1/jobs", key, job({ title: t, action: i === 0 ? "publish" : "draft" })));
    const all = await (await listJobs(req("GET", "/api/v1/jobs?pageSize=2", key))).json();
    expect(all).toMatchObject({ total: 3, totalPages: 2, pageSize: 2 });
    expect(all.data).toHaveLength(2);
    const published = await (await listJobs(req("GET", "/api/v1/jobs?status=PUBLISHED", key))).json();
    expect(published.data.map((j: { title: string }) => j.title)).toEqual(["Role A"]);
    expect((await listJobs(req("GET", "/api/v1/jobs?pageSize=1000", key))).status).toBe(422);
  });

  it("serves valid slugs and enums on /meta", async () => {
    const key = await makeKey(["jobs:read"]);
    const body = await (await getMeta(req("GET", "/api/v1/meta", key))).json();
    expect(body.categories.map((c: { slug: string }) => c.slug)).toContain("backend-development");
    expect(body.workModes).toEqual(["ONSITE", "HYBRID", "REMOTE"]);
  });
});

describe("bulk", () => {
  it("creates good items, reports bad ones, and never lets one failure block the rest", async () => {
    const key = await makeKey();
    const res = await bulkPost(req("POST", "/api/v1/jobs/bulk", key, { jobs: [job({ title: "Role One" }), job({ title: "x" }), job({ title: "Role One" }), job({ title: "Role Two", company: { name: "Other Co" } })] }));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.summary).toEqual({ total: 4, created: 2, failed: 2 });
    expect(body.results.map((r: { status: string }) => r.status)).toEqual(["created", "failed", "failed", "created"]);
    expect(body.results[1].error.code).toBe("VALIDATION_ERROR");
    expect(body.results[2].error.code).toBe("DUPLICATE_JOB");
    expect(await db.job.count()).toBe(2);
  });

  it("needs jobs:publish only when an item asks to publish, and caps the batch size", async () => {
    const writer = await makeKey(["jobs:write"]);
    expect((await bulkPost(req("POST", "/api/v1/jobs/bulk", writer, { jobs: [job({ action: "publish" })] }))).status).toBe(403);
    expect((await bulkPost(req("POST", "/api/v1/jobs/bulk", writer, { jobs: [job()] }))).status).toBe(200);
    const many = Array.from({ length: 26 }, (_, i) => job({ title: `Role ${i}` }));
    expect((await bulkPost(req("POST", "/api/v1/jobs/bulk", writer, { jobs: many }))).status).toBe(422);
  });
});

describe("audit and OpenAPI", () => {
  it("records API actions in the audit log with the key and request id", async () => {
    const key = await makeKey();
    const res = await createJob(req("POST", "/api/v1/jobs", key, job({ action: "publish" })));
    const requestId = res.headers.get("x-request-id");
    const entries = await db.auditLog.findMany({ where: { requestId: requestId! } });
    expect(entries.map((e) => e.action)).toEqual(expect.arrayContaining(["job.created", "job.published"]));
    expect(entries[0]).toMatchObject({ actorType: "API_KEY", actorLabel: "test" });
  });

  it("never stores the API key itself", async () => {
    const key = await makeKey();
    const rows = await db.apiKey.findMany();
    expect(JSON.stringify(rows)).not.toContain(key);
    expect(rows[0]!.keyHash).toMatch(/^[0-9a-f]{64}$/);
  });

  it("generates a GPT-Actions-compatible OpenAPI 3.1 document for every endpoint", () => {
    const spec = buildOpenApiSpec("https://careerdrop.test") as { openapi: string; paths: Record<string, Record<string, { operationId: string; description: string }>> };
    expect(spec.openapi).toBe("3.1.0");
    const ops = Object.values(spec.paths).flatMap((p) => Object.values(p));
    expect(ops.map((o) => o.operationId).sort()).toEqual(["bulkCreateJobs", "checkDuplicate", "createJob", "expireJob", "getJob", "getMeta", "listJobs", "publishJob", "submitInterview", "updateJob"]);
    // GPT Actions rejects descriptions over 300 characters.
    for (const o of ops) expect(o.description.length).toBeLessThanOrEqual(300);
  });
});

it("accepts only pending interviews and safely replays submissions", async () => {
  const key = await makeKey(["jobs:write"]);
  const path = "/api/v1/interviews";
  const input = { companyName: "Example", role: "Developer", total: 3, author: "Private" };
  expect((await submitInterview(req("POST", path, null, input))).status).toBe(401);
  expect((await submitInterview(req("POST", path, await makeKey(["jobs:read"]), input))).status).toBe(403);
  expect((await submitInterview(req("POST", path, key, { ...input, status: "APPROVED" }))).status).toBe(422);
  const send = () => submitInterview(req("POST", path, key, input, { "Idempotency-Key": "interview-test-001" }));
  const response = await send();
  expect(response.status).toBe(201);
  const result = await response.json();
  expect(result).toEqual({ data: { id: expect.any(String), status: "PENDING" } });
  expect(await (await send()).json()).toEqual(result);
  expect(await db.interview.count()).toBe(1);
  expect(await db.interview.findFirst()).toMatchObject({ anonymous: true, author: null, rounds: [] });
});
