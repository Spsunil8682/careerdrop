import { expect, test } from "@playwright/test";

test("home page shows the hero, live counts and categories", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: "Your Next Opportunity Starts Here" })).toBeVisible();
  await expect(page.getByText("Live jobs")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Popular job categories" })).toBeVisible();
  await expect(page.getByRole("link", { name: /Frontend Development/ }).first()).toBeVisible();
});

test("searching from the hero lands on the filtered listing", async ({ page }) => {
  await page.goto("/");
  await page.getByPlaceholder("Job title, company or skills").fill("react");
  await page.getByRole("button", { name: "Search jobs" }).click();
  await expect(page).toHaveURL(/\/jobs\?q=react/);
  await expect(page.locator("article").first()).toBeVisible();
});

test("listing filters live in the URL and can be cleared", async ({ page }) => {
  await page.goto("/jobs?workMode=remote");
  await expect(page.getByText(/Showing|No jobs found/)).toBeVisible();
  const cards = await page.locator("article").count();
  expect(cards).toBeGreaterThan(0);
  for (const card of await page.locator("article").all()) await expect(card).toContainText(/Remote/);
  // Hand-edited garbage in the URL must not break the page.
  const res = await page.goto("/jobs?workMode=nonsense&experience=999&page=-4&salary=abc");
  expect(res?.status()).toBe(200);
  await expect(page.locator("article").first()).toBeVisible();
});

test("an empty search shows the empty state", async ({ page }) => {
  await page.goto("/jobs?q=zzzzqqqxxnotarealjob");
  await expect(page.getByText("No jobs match your search")).toBeVisible();
});

test("job details show apply options and a tracked redirect link", async ({ page, isMobile }) => {
  await page.goto("/jobs");
  await page.locator("article").first().getByRole("link", { name: /View details/i }).click();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByRole("heading", { name: "How to apply" })).toBeVisible();
  const apply = page.getByRole("link", { name: /Apply Now/ }).first();
  await expect(apply).toHaveAttribute("href", /^\/go\//);
  await expect(apply).toHaveAttribute("target", "_blank");
  await expect(apply).toHaveAttribute("rel", /noopener/);
  await expect(page.getByText("CareerDrop is a job aggregator, not the hiring company")).toBeVisible();
  if (isMobile) await expect(page.locator("div.fixed").getByRole("link", { name: /Apply Now|How to apply/ })).toBeVisible();
});

test("unknown job shows the not-found page", async ({ page }) => {
  await page.goto("/jobs/this-job-does-not-exist");
  await expect(page.getByText(/couldn.t find that page|could not be found/i)).toBeVisible();
});

test("static and SEO routes respond", async ({ request }) => {
  for (const path of ["/about", "/contact", "/privacy-policy", "/terms", "/disclaimer", "/report-job", "/community", "/remote-jobs", "/fresher-jobs", "/internships"]) {
    expect((await request.get(path)).status(), path).toBe(200);
  }
  expect(await (await request.get("/robots.txt")).text()).toContain("Disallow: /admin");
  expect(await (await request.get("/sitemap.xml")).text()).toContain("<urlset");
});

test("admin area is not reachable without signing in", async ({ page }) => {
  await page.goto("/admin/jobs");
  await expect(page).toHaveURL(/\/admin\/login/);
});

test("sharing an interview allows partial rounds and anonymous submission", async ({ page }) => {
  await page.goto("/interviews/submit");
  await page.getByLabel("Company name").fill("Interview Test Company");
  await page.getByLabel("Job role").fill("Test Engineer");
  await page.getByLabel("Total number of interview rounds").fill("5");
  await expect(page.getByLabel("Round name")).toHaveCount(1);
  await page.getByLabel("Round name").fill("Technical");
  await page.getByLabel("Interview experience and questions asked").fill("How would you test a search form?");
  await page.getByRole("button", { name: "Add Another Round" }).click();
  await expect(page.getByLabel("Round name")).toHaveCount(2);
  await page.getByRole("button", { name: "Remove", exact: true }).click();
  await expect(page.getByLabel("Round name")).toHaveValue("Technical");
  await page.getByLabel("Post anonymously").check();
  await expect(page.getByLabel("Your name")).toHaveCount(0);
  await expect(page.getByLabel("LinkedIn profile URL")).toHaveCount(0);
  await page.getByRole("button", { name: "Submit Experience" }).click();
  await expect(page.getByText(/pending admin approval/)).toBeVisible();
  await page.goto("/interviews");
  await expect(page.getByText("Interview Test Company")).toHaveCount(0);
});
