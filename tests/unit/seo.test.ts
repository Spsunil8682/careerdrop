import { describe, expect, it } from "vitest";
import type { PublicJobDetail } from "@/lib/job-dto";
import { breadcrumbJsonLd, buildMetadata, jobDescriptionHtml, jobPostingEligibility, jobPostingJsonLd } from "@/lib/seo";

describe("social previews", () => {
  const page = { title: "Jobs", description: "Latest jobs", path: "/jobs" };

  it("uses the branded image for both networks without changing noindex", () => {
    const metadata = buildMetadata({ ...page, noindex: true });
    const images = [{ url: expect.stringMatching(/^https?:\/\/.+\/careerdrop-share\.png$/), width: 1200, height: 630 }];
    expect(metadata).toMatchObject({ openGraph: { images }, twitter: { images }, robots: { index: false } });
  });

  it("keeps page-specific images", () => {
    const image = "https://example.com/job.png";
    const images = [{ url: image }];
    expect(buildMetadata({ ...page, image })).toMatchObject({ openGraph: { images }, twitter: { images } });
  });
});

const NOW = new Date("2026-12-15T10:00:00Z");

const base: PublicJobDetail = {
  id: "j1", slug: "react-dev-acme", title: "React Developer",
  company: { name: "Acme", slug: "acme", logoUrl: "https://acme.example/logo.png", websiteUrl: "https://acme.example" },
  category: { name: "Frontend", slug: "frontend" }, source: { name: "LinkedIn", slug: "linkedin" }, skills: [{ name: "React", slug: "react" }, { name: "TypeScript", slug: "typescript" }],
  location: "Pune, India", city: "Pune", state: "Maharashtra", country: "IN", workMode: "HYBRID", employmentType: "FULL_TIME",
  experienceMin: 2, experienceMax: 4, experienceText: "2–4 years", salaryText: "₹10–15 LPA", salaryMin: 1_000_000, salaryMax: 1_500_000, salaryCurrency: "INR", salaryPeriod: "YEAR",
  postedAt: new Date("2026-12-10T00:00:00Z"), originalPostedAt: new Date("2026-12-09T00:00:00Z"), publishedAt: new Date("2026-12-10T00:00:00Z"), expiresAt: new Date("2027-01-15T00:00:00Z"),
  isFeatured: false, isDemo: false, status: "PUBLISHED",
  description: "Build interfaces in React for customers. ".repeat(4), responsibilities: ["Ship features"], qualifications: ["2+ years React"],
  applicationInstructions: null, sourceUrl: null, seoTitle: null, seoDescription: null, updatedAt: NOW, asOf: NOW, closed: false, companyDescription: null, applicationMethods: [],
};

describe("jobPostingEligibility", () => {
  it("accepts a complete, open, real job", () => {
    expect(jobPostingEligibility(base).eligible).toBe(true);
  });
  it.each([
    ["demo jobs", { isDemo: true }, "demo job"],
    ["unpublished jobs", { status: "DRAFT" as const }, "not published"],
    ["expired status", { status: "EXPIRED" as const }, "not published"],
    ["a passed deadline", { expiresAt: new Date("2026-12-01T00:00:00Z") }, "closed"],
    ["short descriptions", { description: "Too short." }, "description too short"],
    ["a missing posting date", { originalPostedAt: null, publishedAt: null, postedAt: null }, "no posting date"],
    ["a missing country", { country: null }, "no country"],
    ["on-site jobs with no locality", { city: null, state: null, workMode: "ONSITE" as const }, "no locality"],
  ])("rejects %s", (_name, patch, reason) => {
    expect(jobPostingEligibility({ ...base, ...patch }, NOW)).toEqual({ eligible: false, reason });
  });
  it("does not require a city for remote jobs", () => {
    expect(jobPostingEligibility({ ...base, workMode: "REMOTE", city: null, state: null }, NOW).eligible).toBe(true);
  });
});

describe("jobPostingJsonLd", () => {
  it("returns null for ineligible jobs, so nothing is marked up that isn't on the page", () => {
    expect(jobPostingJsonLd({ ...base, isDemo: true })).toBeNull();
    expect(jobPostingJsonLd({ ...base, closed: true, expiresAt: new Date("2026-12-01T00:00:00Z") })).toBeNull();
  });

  it("describes the job with the data shown on the page", () => {
    const ld = jobPostingJsonLd(base)! as Record<string, unknown>;
    expect(ld["@type"]).toBe("JobPosting");
    expect(ld).toMatchObject({
      title: "React Developer", datePosted: "2026-12-09", employmentType: "FULL_TIME", validThrough: "2027-01-15T00:00:00.000Z",
      hiringOrganization: { name: "Acme", sameAs: "https://acme.example" },
      jobLocation: { address: { addressLocality: "Pune", addressRegion: "Maharashtra", addressCountry: "IN" } },
      baseSalary: { currency: "INR", value: { minValue: 1_000_000, maxValue: 1_500_000, unitText: "YEAR" } },
      experienceRequirements: { monthsOfExperience: 24 },
      url: expect.stringContaining("/jobs/react-dev-acme"),
    });
    expect(ld.skills).toBe("React, TypeScript");
  });

  it("uses remote markup for remote jobs and omits salary when unknown", () => {
    const ld = jobPostingJsonLd({ ...base, workMode: "REMOTE", salaryMin: null, salaryMax: null, salaryCurrency: null, salaryPeriod: null })! as Record<string, unknown>;
    expect(ld.jobLocationType).toBe("TELECOMMUTE");
    expect(ld.applicantLocationRequirements).toEqual({ "@type": "Country", name: "IN" });
    expect(ld.jobLocation).toBeUndefined();
    expect(ld.baseSalary).toBeUndefined();
  });

  it("maps internships and contracts to schema.org values", () => {
    expect((jobPostingJsonLd({ ...base, employmentType: "INTERNSHIP" })! as Record<string, unknown>).employmentType).toBe("INTERN");
    expect((jobPostingJsonLd({ ...base, employmentType: "CONTRACT" })! as Record<string, unknown>).employmentType).toBe("CONTRACTOR");
  });

  it("escapes user text in the description HTML", () => {
    const html = jobDescriptionHtml({ description: "Hello <script>alert(1)</script> & welcome\n\nSecond", responsibilities: ["Use <b>bold</b>"], qualifications: [] });
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;");
    expect(html).toContain("&lt;b&gt;bold&lt;/b&gt;");
    expect(html).toContain("<p>Second</p>");
  });
});

describe("breadcrumbJsonLd", () => {
  it("numbers items from 1", () => {
    const ld = breadcrumbJsonLd([{ name: "Home", url: "https://x.test/" }, { name: "Jobs", url: "https://x.test/jobs" }]);
    expect(ld.itemListElement.map((i) => i.position)).toEqual([1, 2]);
  });
});
