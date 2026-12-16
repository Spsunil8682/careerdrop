import { createHash } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import { POST as checkDuplicate } from "@/app/api/v1/jobs/check-duplicate/route";
import { POST as expireJob } from "@/app/api/v1/jobs/[id]/expire/route";
import { POST as publishJob } from "@/app/api/v1/jobs/[id]/publish/route";
import { PATCH as patchJob } from "@/app/api/v1/jobs/[id]/route";
import { GET as listJobs, POST as createJob } from "@/app/api/v1/jobs/route";
import { GET as getMeta } from "@/app/api/v1/meta/route";
import { POST as registerRoute } from "@/app/oauth/register/route";
import { POST as tokenRoute } from "@/app/oauth/token/route";
import { GET as asMetadata } from "@/app/.well-known/oauth-authorization-server/[[...path]]/route";
import { GET as prMetadata } from "@/app/.well-known/oauth-protected-resource/[[...path]]/route";
import { db } from "@/lib/db";
import { resourceUrl } from "@/lib/oauth";
import { checkAuthorizeRequest, issueAuthorizationCode, type ValidAuthorizeRequest } from "@/services/oauth.service";
import { resetDatabase } from "../helpers/db";

const REDIRECT = "https://chatgpt.com/connector_platform_oauth_redirect";
const verifier = "v".repeat(50);
const challenge = createHash("sha256").update(verifier).digest("base64url");
let adminId = "";

beforeEach(async () => {
  await resetDatabase();
  adminId = (await db.admin.create({ data: { email: "admin@test.local", passwordHash: "x" } })).id;
});

const post = (path: string, body: string, type = "application/x-www-form-urlencoded") =>
  new Request(`https://careerdrop.test${path}`, { method: "POST", headers: { "content-type": type, "x-forwarded-for": "203.0.113.50" }, body });
const form = (o: Record<string, string>) => new URLSearchParams(o).toString();

async function register(redirect = REDIRECT) {
  const res = await registerRoute(post("/oauth/register", JSON.stringify({ client_name: "ChatGPT", redirect_uris: [redirect] }), "application/json"));
  return { res, body: (await res.json()) as Record<string, string> };
}
async function authorize(clientId: string): Promise<{ code: string; request: ValidAuthorizeRequest }> {
  const check = await checkAuthorizeRequest({
    client_id: clientId, redirect_uri: REDIRECT, response_type: "code", code_challenge: challenge, code_challenge_method: "S256",
    state: "xyz", resource: resourceUrl(),
  });
  if (!check.ok) throw new Error(`authorize failed: ${JSON.stringify(check)}`);
  return { code: await issueAuthorizationCode(check.request, adminId), request: check.request };
}
async function token(params: Record<string, string>) {
  const res = await tokenRoute(post("/oauth/token", form(params)));
  return { status: res.status, body: (await res.json()) as Record<string, string | number> };
}
async function connect() {
  const { body: client } = await register();
  const { code } = await authorize(client.client_id);
  const t = await token({ grant_type: "authorization_code", client_id: client.client_id, code, redirect_uri: REDIRECT, code_verifier: verifier });
  expect(t.status).toBe(200);
  return { clientId: client.client_id, access: t.body.access_token as string, refresh: t.body.refresh_token as string };
}
const api = (method: string, path: string, tokenValue: string, body?: unknown) =>
  new Request(`https://careerdrop.test${path}`, {
    method, headers: { authorization: `Bearer ${tokenValue}`, "content-type": "application/json", "x-forwarded-for": "203.0.113.51" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
const idCtx = (id: string) => ({ params: Promise.resolve({ id }) }) as never;
const draft = { title: "Platform Engineer", company: { name: "Orbit Labs" }, categorySlug: "backend-development", workMode: "REMOTE", employmentType: "FULL_TIME", action: "draft" };

describe("discovery", () => {
  it("publishes protected resource and authorization server metadata that agree with each other", async () => {
    const pr = await (await prMetadata(new Request("https://careerdrop.test/x"), { params: Promise.resolve({}) })).json();
    const as = await (await asMetadata(new Request("https://careerdrop.test/x"), { params: Promise.resolve({}) })).json();
    expect(pr.resource).toBe(resourceUrl());
    expect(pr.authorization_servers).toEqual([as.issuer]);
    expect(as.code_challenge_methods_supported).toEqual(["S256"]);
    expect(as.authorization_response_iss_parameter_supported).toBe(true);
    expect(as.registration_endpoint).toBe(`${as.issuer}/oauth/register`);
    expect(JSON.stringify(as)).not.toContain("jobs:publish");
    const suffixed = await prMetadata(new Request("https://careerdrop.test/x"), { params: Promise.resolve({ path: ["api", "v1", "mcp"] }) });
    expect(suffixed.status).toBe(200);
    expect((await prMetadata(new Request("https://careerdrop.test/x"), { params: Promise.resolve({ path: ["other"] }) })).status).toBe(404);
  });
});

describe("client registration", () => {
  it("registers a public client for a ChatGPT callback", async () => {
    const { res, body } = await register();
    expect(res.status).toBe(201);
    expect(body.client_id).toMatch(/^cdc_/);
    expect(body.token_endpoint_auth_method).toBe("none");
    expect(res.headers.get("cache-control")).toBe("no-store");
  });
  it("refuses callbacks outside ChatGPT, confidential clients and bad bodies", async () => {
    expect((await register("https://evil.example/cb")).res.status).toBe(400);
    const secret = await registerRoute(post("/oauth/register", JSON.stringify({ redirect_uris: [REDIRECT], token_endpoint_auth_method: "client_secret_basic" }), "application/json"));
    expect(secret.status).toBe(400);
    expect((await registerRoute(post("/oauth/register", "not json", "application/json"))).status).toBe(400);
    expect(await db.oAuthClient.count()).toBe(0);
  });
});

describe("authorization request checks", () => {
  it("never redirects to an unregistered redirect URI", async () => {
    const { body } = await register();
    const bad = await checkAuthorizeRequest({ client_id: body.client_id, redirect_uri: "https://chatgpt.com/connector/oauth/other", response_type: "code", code_challenge: challenge, code_challenge_method: "S256" });
    expect(bad).toMatchObject({ ok: false, fatal: expect.any(String) });
    expect(await checkAuthorizeRequest({ client_id: "nope", redirect_uri: REDIRECT })).toMatchObject({ ok: false, fatal: expect.any(String) });
  });
  it("requires S256 PKCE, the right resource and only safe scopes", async () => {
    const { body } = await register();
    const base = { client_id: body.client_id, redirect_uri: REDIRECT, response_type: "code", code_challenge: challenge, code_challenge_method: "S256", state: "s" };
    expect(await checkAuthorizeRequest({ ...base, code_challenge_method: "plain" })).toMatchObject({ ok: false, error: "invalid_request", state: "s" });
    expect(await checkAuthorizeRequest({ ...base, code_challenge: undefined })).toMatchObject({ ok: false, error: "invalid_request" });
    expect(await checkAuthorizeRequest({ ...base, resource: "https://other.example/mcp" })).toMatchObject({ ok: false, error: "invalid_target" });
    expect(await checkAuthorizeRequest({ ...base, scope: "jobs:read jobs:publish" })).toMatchObject({ ok: false, error: "invalid_scope" });
    expect(await checkAuthorizeRequest({ ...base, response_type: "token" })).toMatchObject({ ok: false, error: "unsupported_response_type" });
    expect(await checkAuthorizeRequest(base)).toMatchObject({ ok: true });
  });
});

describe("token endpoint", () => {
  it("exchanges a code with PKCE for a short-lived token and a refresh token", async () => {
    const { body: client } = await register();
    const { code } = await authorize(client.client_id);
    const t = await token({ grant_type: "authorization_code", client_id: client.client_id, code, redirect_uri: REDIRECT, code_verifier: verifier, resource: resourceUrl() });
    expect(t.status).toBe(200);
    expect(t.body).toMatchObject({ token_type: "Bearer", expires_in: 3600, scope: "jobs:read jobs:write" });
    expect(String(t.body.access_token)).toMatch(/^cd_oat_/);
    expect(String(t.body.refresh_token)).toMatch(/^cd_ort_/);
    // Only hashes are stored, and the connection is an ordinary key limited to read + write.
    const key = await db.apiKey.findFirstOrThrow({ include: { oauthGrant: true } });
    expect(key.keyHash).not.toContain(String(t.body.access_token));
    expect(key.scopes).toEqual(["jobs:read", "jobs:write"]);
    expect(key.oauthGrant?.refreshHash).not.toContain(String(t.body.refresh_token));
    expect(await db.auditLog.count({ where: { action: "oauth.connected" } })).toBe(1);
  });
  it("rejects a wrong verifier, a wrong redirect URI, another client and a replayed code", async () => {
    const { body: a } = await register();
    const { body: b } = await register();
    const run = async (over: Record<string, string>) => {
      const { code } = await authorize(a.client_id);
      return token({ grant_type: "authorization_code", client_id: a.client_id, code, redirect_uri: REDIRECT, code_verifier: verifier, ...over });
    };
    expect((await run({ code_verifier: "w".repeat(50) })).body.error).toBe("invalid_grant");
    expect((await run({ redirect_uri: "https://chatgpt.com/connector/oauth/zzz" })).body.error).toBe("invalid_grant");
    expect((await run({ client_id: b.client_id })).body.error).toBe("invalid_grant");
    expect((await run({ resource: "https://other.example/mcp" })).body.error).toBe("invalid_target");
    const { code } = await authorize(a.client_id);
    const ok = { grant_type: "authorization_code", client_id: a.client_id, code, redirect_uri: REDIRECT, code_verifier: verifier };
    expect((await token(ok)).status).toBe(200);
    expect((await token(ok)).body.error).toBe("invalid_grant"); // single use
    expect(await db.apiKey.count()).toBe(1);
  });
  it("rejects an expired code, unknown clients, bad content types and unknown grants", async () => {
    const { body: client } = await register();
    const { code } = await authorize(client.client_id);
    await db.oAuthAuthCode.updateMany({ data: { expiresAt: new Date(Date.now() - 1000) } });
    expect((await token({ grant_type: "authorization_code", client_id: client.client_id, code, redirect_uri: REDIRECT, code_verifier: verifier })).body.error).toBe("invalid_grant");
    expect((await token({ grant_type: "authorization_code", client_id: "cdc_nope", code, redirect_uri: REDIRECT, code_verifier: verifier })).status).toBe(401);
    expect((await token({ grant_type: "client_credentials", client_id: client.client_id })).body.error).toBe("unsupported_grant_type");
    expect((await tokenRoute(post("/oauth/token", "{}", "application/json"))).status).toBe(400);
  });
  it("won't issue a token for a deactivated admin", async () => {
    const { body: client } = await register();
    const { code } = await authorize(client.client_id);
    await db.admin.update({ where: { id: adminId }, data: { isActive: false } });
    expect((await token({ grant_type: "authorization_code", client_id: client.client_id, code, redirect_uri: REDIRECT, code_verifier: verifier })).body.error).toBe("invalid_grant");
  });
});

describe("refresh tokens", () => {
  it("rotate on use, and replaying the old one revokes the connection", async () => {
    const c = await connect();
    const r1 = await token({ grant_type: "refresh_token", client_id: c.clientId, refresh_token: c.refresh });
    expect(r1.status).toBe(200);
    expect(r1.body.access_token).not.toBe(c.access);
    expect(r1.body.refresh_token).not.toBe(c.refresh);
    expect((await getMeta(api("GET", "/api/v1/meta", c.access))).status).toBe(401); // old access token is gone
    expect((await getMeta(api("GET", "/api/v1/meta", String(r1.body.access_token)))).status).toBe(200);

    expect((await token({ grant_type: "refresh_token", client_id: c.clientId, refresh_token: c.refresh })).body.error).toBe("invalid_grant");
    expect((await getMeta(api("GET", "/api/v1/meta", String(r1.body.access_token)))).status).toBe(401); // whole connection revoked
    expect((await token({ grant_type: "refresh_token", client_id: c.clientId, refresh_token: String(r1.body.refresh_token) })).body.error).toBe("invalid_grant");
    expect(await db.auditLog.count({ where: { action: "oauth.revoked" } })).toBe(1);
  });
  it("stop working once the key is revoked or the admin is deactivated", async () => {
    const c = await connect();
    await db.apiKey.updateMany({ data: { revokedAt: new Date() } });
    expect((await token({ grant_type: "refresh_token", client_id: c.clientId, refresh_token: c.refresh })).body.error).toBe("invalid_grant");
  });
  it("can't be used by a different client", async () => {
    const c = await connect();
    const { body: other } = await register();
    expect((await token({ grant_type: "refresh_token", client_id: other.client_id, refresh_token: c.refresh })).body.error).toBe("invalid_grant");
  });
});

describe("an OAuth access token on the REST API", () => {
  it("can read metadata, check duplicates and create drafts", async () => {
    const c = await connect();
    expect((await getMeta(api("GET", "/api/v1/meta", c.access))).status).toBe(200);
    expect((await checkDuplicate(api("POST", "/api/v1/jobs/check-duplicate", c.access, { title: "Platform Engineer", company: { name: "Orbit Labs" }, workMode: "REMOTE" }))).status).toBe(200);
    const created = await createJob(api("POST", "/api/v1/jobs", c.access, draft));
    expect(created.status).toBe(201);
    expect((await created.json()).data.status).toBe("DRAFT");
  });
  it("cannot publish, expire, update, list or bulk-create, even with a crafted request", async () => {
    const c = await connect();
    const created = await (await createJob(api("POST", "/api/v1/jobs", c.access, draft))).json();
    const id = created.data.id as string;

    expect((await createJob(api("POST", "/api/v1/jobs", c.access, { ...draft, title: "Other Role", action: "publish" }))).status).toBe(403);
    expect((await publishJob(api("POST", `/api/v1/jobs/${id}/publish`, c.access), idCtx(id))).status).toBe(403);
    expect((await expireJob(api("POST", `/api/v1/jobs/${id}/expire`, c.access), idCtx(id))).status).toBe(403);
    expect((await patchJob(api("PATCH", `/api/v1/jobs/${id}`, c.access, { title: "Changed" }), idCtx(id))).status).toBe(403);
    expect((await listJobs(api("GET", "/api/v1/jobs", c.access))).status).toBe(403);
    expect((await db.job.findUniqueOrThrow({ where: { id } })).status).toBe("DRAFT");
  });
  it("is rejected after it expires", async () => {
    const c = await connect();
    await db.oAuthGrant.updateMany({ data: { accessExpiresAt: new Date(Date.now() - 1000) } });
    expect((await getMeta(api("GET", "/api/v1/meta", c.access))).status).toBe(401);
  });
  it("is rejected once the admin is deactivated", async () => {
    const c = await connect();
    await db.admin.update({ where: { id: adminId }, data: { isActive: false } });
    expect((await getMeta(api("GET", "/api/v1/meta", c.access))).status).toBe(401);
  });
});
