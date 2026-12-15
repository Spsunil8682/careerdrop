import { describe, expect, it } from "vitest";
import { computeFingerprint, deriveJobFields, generateSlug } from "@/lib/job-fields";

describe("computeFingerprint", () => {
  const f = (companyName: string, title: string, citySlug: string | null = "pune", workMode = "ONSITE") => computeFingerprint({ companyName, title, citySlug, workMode });

  it("ignores case, punctuation and legal suffixes", () => {
    expect(f("Acme Pvt. Ltd.", "Frontend Developer")).toBe(f("ACME", "frontend  developer!"));
  });
  it("differs by company, title and place", () => {
    expect(f("Acme", "Frontend Developer")).not.toBe(f("Beta", "Frontend Developer"));
    expect(f("Acme", "Frontend Developer")).not.toBe(f("Acme", "Backend Developer"));
    expect(f("Acme", "Frontend Developer", "pune")).not.toBe(f("Acme", "Frontend Developer", "mumbai"));
  });
  it("treats remote jobs without a city as one place", () => expect(f("Acme", "Dev", null, "REMOTE")).toBe(f("Acme", "Dev", null, "REMOTE")));
});

describe("deriveJobFields", () => {
  const input = { title: "Frontend Developer", companyName: "Acme", categoryName: "Frontend Development", skills: ["React"], location: "Pune, India", city: "Pune", state: "Maharashtra", workMode: "HYBRID" as const };

  it("computes search text, city slug and annual salary", () => {
    const d = deriveJobFields({ ...input, salaryMin: 50_000, salaryMax: 80_000, salaryCurrency: "INR", salaryPeriod: "MONTH", sourceUrl: "https://www.linkedin.com/jobs/view/3912345678?trk=x" });
    expect(d.citySlug).toBe("pune");
    expect(d.searchText).toBe("frontend developer acme frontend development react pune, india pune maharashtra");
    expect(d.salaryMinAnnualInr).toBe(600_000);
    expect(d.salaryMaxAnnualInr).toBe(960_000);
    expect(d.sourceUrlKey).toBe("linkedin.com/jobs/view/3912345678");
  });
  it("uses the original posting date for sorting, falling back to the publish date", () => {
    const original = new Date("2026-12-01"), published = new Date("2026-12-10");
    expect(deriveJobFields({ ...input, originalPostedAt: original, publishedAt: published }).postedAt).toBe(original);
    expect(deriveJobFields({ ...input, publishedAt: published }).postedAt).toBe(published);
    expect(deriveJobFields(input).postedAt).toBeNull();
  });
  it("leaves unknown values null", () => {
    const d = deriveJobFields({ ...input, city: null });
    expect(d.citySlug).toBeNull();
    expect(d.salaryMinAnnualInr).toBeNull();
    expect(d.sourceUrlKey).toBeNull();
  });
});

describe("generateSlug", () => {
  it("builds title-company slugs and avoids collisions", async () => {
    const taken = new Set(["frontend-developer-acme", "frontend-developer-acme-2"]);
    const exists = async (s: string) => taken.has(s);
    expect(await generateSlug("Frontend Developer", "Acme", async () => false)).toBe("frontend-developer-acme");
    expect(await generateSlug("Frontend Developer", "Acme", exists)).toBe("frontend-developer-acme-3");
  });
});
