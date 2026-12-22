import { beforeEach, expect, it } from "vitest";
import { POST, GET } from "@/app/api/v1/mcp/route";
import { db } from "@/lib/db";
import { createKey } from "@/services/apikey.service";
import { resetDatabase } from "../helpers/db";

const url = "https://careerdrop.test/api/v1/mcp";
const query = { title: "Frontend Developer", company: { name: "Example Tech" }, workMode: "REMOTE" };
const draft = { job: { ...query, employmentType: "FULL_TIME" }, confirmed: true, idempotencyKey: "draft-test-1" };
let key: string;
let admin: string;
beforeEach(async () => {
  await resetDatabase();
  admin = (await db.admin.create({ data: { email: "publisher@test.local", passwordHash: "x" } })).id;
  key = (await createKey({ name: "publisher", scopes: ["jobs:read", "jobs:write"], rateLimitPerMinute: 100 },
    { type: "ADMIN", id: admin, label: "test" })).key;
});
function rpc(method: string, params = {}, id: number | null = 1, token = key) {
  return POST(new Request(url, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json, text/event-stream", authorization: "Bearer " + token },
    body: JSON.stringify({ jsonrpc: "2.0", method, params, id: id ?? undefined }),
  }));
}
async function call(name: string, args: unknown, id = 1) {
  const res = await rpc("tools/call", { name, arguments: args }, id);
  const body = await res.json();
  expect(body.id).toBe(id);
  return { error: body.result.isError, data: JSON.parse(body.result.content[0].text) };
}

it("authenticates initialization and discovery and accepts notifications", async () => {
  expect(GET().status).toBe(405);
  expect((await POST(new Request(url, { method: "POST" }))).status).toBe(401);
  expect((await rpc("tools/list", {}, 1, "bad")).status).toBe(401);
  const init = await rpc("initialize", { protocolVersion: "2025-06-18" });
  expect((await init.json()).result.protocolVersion).toBe("2025-06-18");
  expect((await rpc("notifications/initialized", {}, null)).status).toBe(202);
  const { result } = await (await rpc("tools/list")).json();
  expect(result.tools.map((t: { name: string }) => t.name)).toEqual(["getMeta", "checkDuplicate", "createDraft"]);
  expect(result.tools[2].inputSchema.properties.job.properties.action).toBeUndefined();
});

it("reads live metadata, checks duplicates and replays drafts across different RPC ids", async () => {
  expect((await call("getMeta", {})).data.categories).toContainEqual(expect.objectContaining({ slug: "frontend-development" }));
  expect((await call("checkDuplicate", query)).data.isDuplicate).toBe(false);
  const first = await call("createDraft", draft);
  expect(first).toMatchObject({ error: false, data: { status: "DRAFT", publicUrl: null } });
  expect(await call("createDraft", draft, 2)).toEqual(first);
  expect((await call("checkDuplicate", query)).data.isDuplicate).toBe(true);
  expect((await call("createDraft", { ...draft, idempotencyKey: "new-key-123" })).error).toBe(true);
  expect((await call("createDraft", { ...draft, job: { ...draft.job, title: "Another role" } })).error).toBe(true);
  expect(await db.job.count()).toBe(1);
});

it("rejects unauthorized writes, unapproved drafts, hidden tools and publication even for privileged keys", async () => {
  const actor = { type: "ADMIN" as const, id: admin, label: "test" };
  const read = await createKey({ name: "read", scopes: ["jobs:read"], rateLimitPerMinute: 100 }, actor);
  expect((await rpc("tools/call", { name: "createDraft", arguments: draft }, 1, read.key)).status).toBe(403);
  key = (await createKey({ name: "all", scopes: ["jobs:read", "jobs:write", "jobs:publish"], rateLimitPerMinute: 100 }, actor)).key;
  for (const name of ["publish", "submitInterview"]) expect((await call(name, draft)).error).toBe(true);
  for (const [i, args] of [{ confirmed: false }, { action: "publish" }, { job: { ...draft.job, action: "publish" } }].entries()) {
    expect((await call("createDraft", { ...draft, ...args, idempotencyKey: "bad-draft-" + i })).error).toBe(true);
  }
  expect(await db.job.count()).toBe(0);
});

it("only accepts the actual reviewed IDs for a possible duplicate", async () => {
  const job = { ...draft.job, title: "Senior Frontend Developer React" };
  const first = await call("createDraft", { ...draft, job });
  const near = { ...job, title: job.title + " JS" };
  const save = (id: string, idempotencyKey: string) => call("createDraft", {
    ...draft, job: near, confirmedPossibleMatchIds: [id], idempotencyKey,
  });
  expect((await save("different-id", "wrong-match")).error).toBe(true);
  expect((await save(first.data.id, "verified-match")).data.status).toBe("DRAFT");
  expect(await db.job.count({ where: { status: "DRAFT" } })).toBe(2);
});
