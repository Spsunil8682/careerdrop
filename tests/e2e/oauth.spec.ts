import { createHash, randomBytes } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";

const EMAIL = process.env.SEED_ADMIN_EMAIL ?? "admin@careerdrop.local";
const PASSWORD = process.env.SEED_ADMIN_PASSWORD ?? "dev-only-change-me-123";
const REDIRECT = "https://chatgpt.com/connector_platform_oauth_redirect";

const verifier = randomBytes(48).toString("base64url");
const challenge = createHash("sha256").update(verifier).digest("base64url");

function authorizeUrl(clientId: string, resource: string, state: string) {
  const q = new URLSearchParams({
    response_type: "code", client_id: clientId, redirect_uri: REDIRECT, code_challenge: challenge, code_challenge_method: "S256",
    state, scope: "jobs:read jobs:write", resource,
  });
  return `/oauth/authorize?${q}`;
}

/** Stands in for ChatGPT's callback so the browser stays on the test server, and returns the redirect it received. */
async function captureCallback(page: Page) {
  let seen: URL | null = null;
  await page.route("https://chatgpt.com/**", (route) => {
    seen = new URL(route.request().url());
    return route.fulfill({ status: 200, contentType: "text/html", body: "<p>callback</p>" });
  });
  return () => seen;
}

test.describe.serial("OAuth for the MCP endpoint", () => {
  let clientId = "";
  let resource = "";
  let issuer = "";

  test("discovery metadata is published and consistent", async ({ request }) => {
    const pr = await (await request.get("/.well-known/oauth-protected-resource")).json();
    const as = await (await request.get("/.well-known/oauth-authorization-server")).json();
    resource = pr.resource;
    issuer = as.issuer;
    expect(pr.resource).toMatch(/\/api\/v1\/mcp$/);
    expect(pr.authorization_servers).toEqual([as.issuer]);
    expect(as.code_challenge_methods_supported).toEqual(["S256"]);
    expect(as.scopes_supported).not.toContain("jobs:publish");
    expect((await request.get("/.well-known/oauth-protected-resource/api/v1/mcp")).ok()).toBe(true);
  });

  test("registration only accepts ChatGPT callbacks", async ({ request }) => {
    const bad = await request.post("/oauth/register", { data: { client_name: "x", redirect_uris: ["https://evil.example/cb"] } });
    expect(bad.status()).toBe(400);
    const ok = await request.post("/oauth/register", { data: { client_name: "E2E ChatGPT", redirect_uris: [REDIRECT] } });
    expect(ok.status()).toBe(201);
    clientId = (await ok.json()).client_id;
  });

  test("an unknown redirect address shows an error page and never redirects", async ({ page }) => {
    const q = new URLSearchParams({ response_type: "code", client_id: clientId, redirect_uri: "https://evil.example/cb", code_challenge: challenge, code_challenge_method: "S256" });
    await page.goto(`/oauth/authorize?${q}`);
    await expect(page.getByText(/redirect address isn't registered/i)).toBeVisible();
  });

  test("admin signs in, approves, and the code is exchanged for a draft-only token", async ({ page, request, baseURL }) => {
    const callback = await captureCallback(page);
    await page.goto(authorizeUrl(clientId, resource, "state-123"));

    // Not signed in: sent to the login page, which brings us back to the same request.
    await expect(page).toHaveURL(/\/admin\/login\?next=/);
    await page.getByLabel("Email").fill(EMAIL);
    await page.getByLabel("Password").fill(PASSWORD);
    await page.getByRole("button", { name: "Sign in" }).click();

    await expect(page.getByRole("heading", { name: /Connect E2E ChatGPT\?/ })).toBeVisible();
    await expect(page.getByText(/will not be able to publish/i)).toBeVisible();
    await page.getByRole("button", { name: "Allow" }).click();
    await expect.poll(() => callback()?.searchParams.get("code")).toBeTruthy();

    const cb = callback()!;
    expect(cb.origin + cb.pathname).toBe(REDIRECT);
    expect(cb.searchParams.get("state")).toBe("state-123");
    expect(cb.searchParams.get("iss")).toBe(issuer);
    expect(issuer).toBe(baseURL);

    const token = await request.post("/oauth/token", {
      form: { grant_type: "authorization_code", client_id: clientId, code: cb.searchParams.get("code")!, redirect_uri: REDIRECT, code_verifier: verifier, resource },
    });
    expect(token.status()).toBe(200);
    const tokens = await token.json();
    expect(tokens.token_type).toBe("Bearer");

    const auth = { Authorization: `Bearer ${tokens.access_token}` };
    expect((await request.get("/api/v1/meta", { headers: auth })).status()).toBe(200);
    expect((await request.post("/api/v1/jobs/bulk", { headers: auth, data: { jobs: [] } })).status()).toBe(403);
    expect((await request.get("/api/v1/jobs", { headers: auth })).status()).toBe(403);
    expect((await request.post("/api/v1/jobs/someid/publish", { headers: auth })).status()).toBe(403);
    expect((await request.get("/api/v1/meta")).status()).toBe(401);

    // The code is single-use.
    const replay = await request.post("/oauth/token", {
      form: { grant_type: "authorization_code", client_id: clientId, code: cb.searchParams.get("code")!, redirect_uri: REDIRECT, code_verifier: verifier },
    });
    expect(replay.status()).toBe(400);

    // Refresh rotates the pair.
    const refreshed = await request.post("/oauth/token", { form: { grant_type: "refresh_token", client_id: clientId, refresh_token: tokens.refresh_token } });
    expect(refreshed.status()).toBe(200);
    expect((await refreshed.json()).access_token).not.toBe(tokens.access_token);
  });

  test("cancelling sends access_denied back to the client", async ({ page }) => {
    const callback = await captureCallback(page);
    await page.goto("/admin/login");
    await page.getByLabel("Email").fill(EMAIL);
    await page.getByLabel("Password").fill(PASSWORD);
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByRole("heading", { name: "Overview" })).toBeVisible();

    await page.goto(authorizeUrl(clientId, resource, "state-deny"));
    await page.getByRole("button", { name: "Cancel" }).click();
    await expect.poll(() => callback()?.searchParams.get("error")).toBe("access_denied");
    expect(callback()!.searchParams.get("state")).toBe("state-deny");
    expect(callback()!.searchParams.get("code")).toBeNull();
  });
});
