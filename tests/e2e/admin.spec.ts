import { expect, test, type Page } from "@playwright/test";

const EMAIL = process.env.SEED_ADMIN_EMAIL ?? "admin@careerdrop.local";
const PASSWORD = process.env.SEED_ADMIN_PASSWORD ?? "dev-only-change-me-123";
const unique = `E2E Engineer ${Date.now().toString(36)}`;

async function login(page: Page) {
  await page.goto("/admin/login");
  await page.getByLabel("Email").fill(EMAIL);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: "Overview" })).toBeVisible();
}

test("wrong password is rejected with a generic message", async ({ page }) => {
  await page.goto("/admin/login");
  await page.getByLabel("Email").fill(EMAIL);
  await page.getByLabel("Password").fill("definitely-wrong-password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText(/incorrect email or password/i)).toBeVisible();
  await expect(page).toHaveURL(/\/admin\/login/);
});

test.describe.serial("job publishing flow", () => {
  let jobId = "";

  test("admin creates a draft, publishes it, and visitors can find and apply", async ({ page, request }) => {
    await login(page);
    await page.goto("/admin/jobs/new");

    // Required checks are enforced: an empty form can't be saved.
    await page.getByRole("button", { name: "Save draft" }).click();
    await expect(page.getByText("Enter the job title")).toBeVisible();

    await page.getByLabel("Job title").fill(unique);
    await page.getByLabel("Company", { exact: true }).fill("E2E Testing Co");
    await page.getByLabel("Category").selectOption("backend-development");
    await page.getByLabel("Work mode").selectOption("REMOTE");
    await page.getByLabel("City").fill("Pune");
    await page.getByLabel("Country code").fill("IN");
    await page.getByLabel("Location (as shown)").fill("Remote (India)");
    await page.getByLabel("Min experience (years)").fill("2");
    await page.getByLabel("Max experience (years)").fill("4");
    await page.getByLabel("Job description").fill("An end to end test job. ".repeat(8));
    await page.getByLabel("Skills").fill("Node.js, PostgreSQL");
    await page.getByLabel("Application URL").fill("https://example.com/careers/e2e");
    await page.getByRole("button", { name: "Add another method" }).click();
    await page.locator("#m-type-1").selectOption("EMAIL");
    await page.locator("#m-email-1").fill("hiring@example.com");
    // Email left unverified: it must NOT appear publicly.

    await page.getByRole("button", { name: "Save draft" }).click();
    await page.waitForURL(/\/admin\/jobs\/[a-z0-9]+\?saved=draft/);
    jobId = page.url().match(/jobs\/([a-z0-9]+)/)![1]!;
    await expect(page.getByText("Draft", { exact: true }).first()).toBeVisible();

    // Drafts are invisible to the public.
    await page.goto(`/jobs?q=${encodeURIComponent(unique)}`);
    await expect(page.getByText("No jobs match your search")).toBeVisible();

    // Publish from the edit page.
    await page.goto(`/admin/jobs/${jobId}`);
    await page.getByRole("button", { name: "Publish" }).first().click();
    await expect(page.getByText("Published", { exact: true }).first()).toBeVisible();
    await expect(page.getByText("Share this job")).toBeVisible();

    // Visible on the public listing and detail page.
    await page.goto(`/jobs?q=${encodeURIComponent(unique)}`);
    await expect(page.locator("article")).toHaveCount(1);
    await page.getByRole("link", { name: /View details/i }).click();
    await expect(page.getByRole("heading", { level: 1, name: unique })).toBeVisible();
    await expect(page.getByRole("link", { name: /Apply Now/ }).first()).toHaveAttribute("href", /\/go\//);
    // The unverified email stays private.
    await expect(page.getByText("hiring@example.com")).toHaveCount(0);

    // The apply redirect records a click and goes to the original page.
    const href = (await page.getByRole("link", { name: /Apply Now/ }).first().getAttribute("href"))!;
    const res = await request.get(href, { maxRedirects: 0 });
    expect(res.status()).toBe(302);
    expect(res.headers().location).toBe("https://example.com/careers/e2e");
  });

  test("creating the same job again is blocked as a duplicate", async ({ page }) => {
    await login(page);
    await page.goto("/admin/jobs/new");
    await page.getByLabel("Job title").fill(unique);
    await page.getByLabel("Company", { exact: true }).fill("E2E Testing Co");
    await page.getByLabel("Work mode").selectOption("REMOTE");
    await page.getByLabel("City").fill("Pune");
    await page.getByRole("button", { name: "Save draft" }).click();
    await expect(page.getByText("This job already exists, so it wasn't saved.")).toBeVisible();
  });

  test("unpublishing hides it again, and deleting removes it", async ({ page }) => {
    await login(page);
    await page.goto(`/admin/jobs/${jobId}`);
    await page.getByRole("button", { name: "Unpublish" }).click();
    await expect(page.getByText("Draft", { exact: true }).first()).toBeVisible();
    await page.goto(`/jobs?q=${encodeURIComponent(unique)}`);
    await expect(page.getByText("No jobs match your search")).toBeVisible();

    await page.goto(`/admin/jobs/${jobId}`);
    await page.getByRole("button", { name: "Delete" }).click();
    await page.getByRole("button", { name: "Delete permanently" }).click();
    await page.waitForURL("**/admin/jobs");
  });
});

test("community links are configured in admin and tracked on click", async ({ page, request }) => {
  await login(page);
  await page.goto("/admin/community");
  await page.getByLabel("WhatsApp channel link").fill("https://whatsapp.com/channel/e2etest");
  await page.getByLabel("Telegram channel link").fill("https://t.me/e2etest");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Community links saved")).toBeVisible();

  await page.goto("/");
  await expect(page.getByRole("link", { name: "Join WhatsApp Channel" }).first()).toBeVisible();
  await expect(page.getByRole("link", { name: "Join Telegram Channel" }).first()).toBeVisible();
  await expect(page.getByText("Get instant job alerts. Join our community and never miss your next opportunity.").first()).toBeVisible();

  const res = await request.get("/community/whatsapp?from=home", { maxRedirects: 0 });
  expect(res.status()).toBe(302);
  expect(res.headers().location).toBe("https://whatsapp.com/channel/e2etest");

  // Rejects non-channel links.
  await page.goto("/admin/community");
  await page.getByLabel("WhatsApp channel link").fill("https://evil.example.com/x");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Enter a WhatsApp link")).toBeVisible();

  // Clearing both removes the buttons everywhere, with no placeholder left behind.
  await page.getByLabel("WhatsApp channel link").fill("");
  await page.getByLabel("Telegram channel link").fill("");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Community links saved")).toBeVisible();
  await page.goto("/");
  await expect(page.getByRole("link", { name: /Join (WhatsApp|Telegram) Channel/ })).toHaveCount(0);
});

test("an API key created in admin can publish a job through the public API", async ({ page, request }) => {
  await login(page);
  await page.goto("/admin/api-keys");
  await page.getByRole("button", { name: "Create API key" }).click();
  await page.getByLabel("Name").fill("E2E key");
  await page.getByLabel(/Publish jobs/i).check();
  // jobs:expire is deliberately left off to prove scopes are enforced.
  await page.getByRole("button", { name: "Create key" }).click();
  const key = (await page.getByTestId("new-api-key").textContent())!.trim();
  expect(key).toMatch(/^cd_live_/);

  const title = `API Engineer ${Date.now().toString(36)}`;
  const body = {
    title, company: { name: "API Testing Co" }, categorySlug: "backend-development", workMode: "REMOTE", employmentType: "FULL_TIME", country: "IN",
    description: "Created through the public API during an automated end to end test, with enough text to pass the publish checks.",
    applicationMethods: [{ type: "EXTERNAL_LINK", url: "https://example.com/careers/api" }], action: "publish",
  };
  const created = await request.post("/api/v1/jobs", { headers: { authorization: `Bearer ${key}`, "idempotency-key": `e2e-${Date.now()}` }, data: body });
  expect(created.status()).toBe(201);
  const { data } = await created.json();
  expect(data).toMatchObject({ status: "PUBLISHED", title });
  expect(data.publicUrl).toContain(`/jobs/${data.slug}`);

  // The returned URL is real: the job is live on the public site.
  await page.goto(`/jobs/${data.slug}`);
  await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();

  // Structured data matches the visible page, and the page is indexable with a canonical URL.
  const ld = (await page.locator('script[type="application/ld+json"]').allTextContents()).map((t) => JSON.parse(t));
  const posting = ld.find((d) => d["@type"] === "JobPosting");
  expect(posting).toMatchObject({ title, jobLocationType: "TELECOMMUTE", hiringOrganization: { name: "API Testing Co" }, employmentType: "FULL_TIME" });
  expect(ld.some((d) => d["@type"] === "BreadcrumbList")).toBe(true);
  await expect(page.locator('meta[name="robots"][content*="noindex"]')).toHaveCount(0);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", new RegExp(`/jobs/${data.slug}$`));

  // Without a key the API refuses, and the spec is public.
  expect((await request.get("/api/v1/jobs")).status()).toBe(401);
  const spec = await (await request.get("/api/v1/openapi.json")).json();
  expect(spec.openapi).toBe("3.1.0");

  // Scopes are enforced: this key may publish but not expire.
  const denied = await request.post(`/api/v1/jobs/${data.id}/expire`, { headers: { authorization: `Bearer ${key}` }, data: {} });
  expect(denied.status()).toBe(403);
  expect((await denied.json()).error.code).toBe("FORBIDDEN");

  // Clean up: delete in admin, then revoke the key.
  await page.goto(`/admin/jobs/${data.id}`);
  await page.getByRole("button", { name: "Delete" }).click();
  await page.getByRole("button", { name: "Delete permanently" }).click();
  await page.waitForURL("**/admin/jobs");
  await page.goto("/admin/api-keys");
  await page.getByRole("button", { name: "Revoke" }).first().click();
  await page.getByRole("button", { name: "Revoke key" }).click();
  await expect(page.getByText("API key revoked")).toBeVisible();
});

test("overview dashboard renders analytics for a date range", async ({ page }) => {
  await login(page);
  await expect(page.getByText("Active jobs")).toBeVisible();
  await page.getByRole("link", { name: "Last 7 days" }).click();
  await expect(page).toHaveURL(/range=7d/);
  await expect(page.getByText("Daily job views")).toBeVisible();
});

test("signing out ends the session", async ({ page }) => {
  await login(page);
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/admin\/login/);
  await page.goto("/admin/jobs");
  await expect(page).toHaveURL(/\/admin\/login/);
});

test("analytics requires sign-in and supports grouping",async({page})=>{
 await page.goto("/admin/analytics");
 await expect(page).toHaveURL(/admin\/login/);
 await login(page);
 await page.getByRole("link",{name:"Analytics",exact:true}).click();
 await expect(page.getByText("Unique visitors",{exact:true})).toBeVisible();
 await page.getByLabel("Group activity").selectOption("week");
 await page.getByRole("button",{name:"Apply",exact:true}).click();
 await expect(page).toHaveURL(/interval=week/);
 await expect(page.getByText("Interview engagement")).toBeVisible();
});
