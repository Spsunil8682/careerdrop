import { describe, expect, it } from "vitest";
import { fieldErrors } from "@/validators/common";
import { jobPatchSchema, jobPayloadSchema } from "@/validators/job";

const base = { title: "Backend Developer", company: { name: "Acme" }, workMode: "REMOTE", employmentType: "FULL_TIME" };

describe("jobPayloadSchema", () => {
  it("accepts the minimum a draft needs", () => expect(jobPayloadSchema.safeParse(base).success).toBe(true));

  it("normalises values", () => {
    const r = jobPayloadSchema.parse({
      ...base, salaryMin: 1, salaryMax: 2, salaryCurrency: "inr", salaryPeriod: "YEAR", country: "in",
      originalPostedAt: "2026-12-01", applicationMethods: [{ type: "EMAIL", email: "HR@Acme.Example" }],
    });
    expect(r.salaryCurrency).toBe("INR");
    expect(r.country).toBe("IN");
    expect(r.originalPostedAt).toBeInstanceOf(Date);
    expect(r.applicationMethods?.[0]).toMatchObject({ email: "hr@acme.example", publicContactVerified: false });
  });

  it("rejects unsafe application links", () => {
    for (const url of ["javascript:alert(1)", "http://acme.com/x", "https://localhost/x"]) {
      expect(jobPayloadSchema.safeParse({ ...base, applicationMethods: [{ type: "EXTERNAL_LINK", url }] }).success).toBe(false);
    }
  });

  it("cross-checks experience, salary and dates", () => {
    const errors = (extra: object) => {
      const r = jobPayloadSchema.safeParse({ ...base, ...extra });
      return r.success ? {} : fieldErrors(r.error);
    };
    expect(errors({ experienceMin: 5, experienceMax: 2 })).toHaveProperty("experienceMax");
    expect(errors({ salaryMin: 100, salaryMax: 50, salaryCurrency: "INR", salaryPeriod: "YEAR" })).toHaveProperty("salaryMax");
    expect(errors({ salaryMin: 100, salaryCurrency: "INR" })).toEqual({});
    expect(errors({ salaryMin: 100, salaryCurrency: null, salaryPeriod: "YEAR" })).toHaveProperty("salaryCurrency");
    expect(errors({ originalPostedAt: "2999-01-01" })).toHaveProperty("originalPostedAt");
    expect(errors({ originalPostedAt: "2026-12-10", expiresAt: "2026-12-01" })).toHaveProperty("expiresAt");
  });

  it("requires a country code for WhatsApp", () => {
    const r = (phone: string) => jobPayloadSchema.safeParse({ ...base, applicationMethods: [{ type: "PHONE", phone, whatsappAuthorized: true }] });
    expect(r("+91 98765 43210").success).toBe(true);
    expect(r("098765 43210").success).toBe(false);
  });

  it("rejects unknown enum values and over-long lists", () => {
    expect(jobPayloadSchema.safeParse({ ...base, workMode: "MOON" }).success).toBe(false);
    expect(jobPayloadSchema.safeParse({ ...base, skills: Array.from({ length: 31 }, (_, i) => `s${i}`) }).success).toBe(false);
  });
});

describe("jobPatchSchema", () => {
  it("accepts any subset of fields", () => {
    expect(jobPatchSchema.safeParse({ isFeatured: true }).success).toBe(true);
    expect(jobPatchSchema.safeParse({}).success).toBe(true);
    expect(jobPatchSchema.safeParse({ salaryMin: null }).success).toBe(true);
  });
  it("still validates the fields it is given", () => {
    expect(jobPatchSchema.safeParse({ title: "x" }).success).toBe(false);
    expect(jobPatchSchema.safeParse({ experienceMin: 4, experienceMax: 1 }).success).toBe(false);
  });
});
