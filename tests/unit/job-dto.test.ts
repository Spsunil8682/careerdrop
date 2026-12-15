import { describe, expect, it } from "vitest";
import { isJobClosed, toPublicJobDetail } from "@/lib/job-dto";
import type { JobDetailRow } from "@/repositories/job.repository";

const method = (over: object) => ({ id: "m", jobId: "j", label: null, url: null, email: null, phone: null, whatsappAuthorized: false, publicContactVerified: false, verifiedAt: null, sortOrder: 0, createdAt: new Date(), ...over });

const row = {
  id: "j", slug: "s", title: "T", company: { id: "c", name: "Acme", slug: "acme", logoUrl: null, websiteUrl: null, description: null },
  category: null, source: null, skills: [], location: null, city: null, workMode: "REMOTE", employmentType: "FULL_TIME",
  experienceMin: null, experienceMax: null, salaryMin: null, salaryMax: null, salaryCurrency: null, salaryPeriod: null,
  postedAt: null, originalPostedAt: null, publishedAt: null, expiresAt: null, isFeatured: false, isDemo: false, status: "PUBLISHED",
  description: "d", responsibilities: [], qualifications: [], applicationInstructions: null, sourceUrl: null, state: null, country: null,
  seoTitle: null, seoDescription: null, updatedAt: new Date(),
  applicationMethods: [
    method({ id: "link", type: "EXTERNAL_LINK", url: "https://a.example/x", publicContactVerified: true }),
    method({ id: "pub-email", type: "EMAIL", email: "public@a.example", publicContactVerified: true }),
    method({ id: "private-email", type: "EMAIL", email: "secret@a.example", publicContactVerified: false }),
    method({ id: "private-phone", type: "PHONE", phone: "+919999999999", whatsappAuthorized: true, publicContactVerified: false }),
    method({ id: "pub-phone", type: "PHONE", phone: "+918888888888", whatsappAuthorized: true, publicContactVerified: true }),
  ],
} as unknown as JobDetailRow;

describe("toPublicJobDetail", () => {
  const dto = toPublicJobDetail(row);

  it("never includes contacts an admin has not verified as public", () => {
    expect(dto.applicationMethods.map((m) => m.id)).toEqual(["link", "pub-email", "pub-phone"]);
    const json = JSON.stringify(dto);
    expect(json).not.toContain("secret@a.example");
    expect(json).not.toContain("+919999999999");
  });
  it("only exposes the field relevant to each method type", () => {
    const [link, email, phone] = dto.applicationMethods;
    expect(link).toMatchObject({ url: "https://a.example/x", email: null, phone: null });
    expect(email).toMatchObject({ email: "public@a.example", url: null });
    expect(phone).toMatchObject({ phone: "+918888888888", whatsappAuthorized: true });
  });
});

describe("isJobClosed", () => {
  const now = new Date("2026-12-15T00:00:00Z");
  it("closes expired jobs and jobs past their deadline", () => {
    expect(isJobClosed({ status: "EXPIRED", expiresAt: null }, now)).toBe(true);
    expect(isJobClosed({ status: "PUBLISHED", expiresAt: new Date("2026-12-14T00:00:00Z") }, now)).toBe(true);
    expect(isJobClosed({ status: "PUBLISHED", expiresAt: new Date("2026-12-20T00:00:00Z") }, now)).toBe(false);
    expect(isJobClosed({ status: "PUBLISHED", expiresAt: null }, now)).toBe(false);
  });
});
