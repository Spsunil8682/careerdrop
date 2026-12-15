import { describe, expect, it } from "vitest";
import { getPublishIssues, isMethodPublic, type PublishCheckInput } from "@/lib/job-rules";

const ok: PublishCheckInput = {
  title: "Frontend Developer",
  companyName: "Acme",
  description: "x".repeat(120),
  hasCategory: true,
  applicationMethods: [{ type: "EXTERNAL_LINK", url: "https://acme.example/jobs/1", publicContactVerified: true }],
};

describe("getPublishIssues", () => {
  it("passes a complete job", () => expect(getPublishIssues(ok)).toEqual([]));

  it("reports each missing requirement", () => {
    const fields = getPublishIssues({ ...ok, title: " ", companyName: "", description: "short", hasCategory: false, applicationMethods: [] }).map((i) => i.field);
    expect(fields).toEqual(["title", "company", "description", "category", "applicationMethods"]);
  });

  it("does not count an unverified email or phone as a way to apply", () => {
    const issues = getPublishIssues({ ...ok, applicationMethods: [{ type: "EMAIL", email: "hr@acme.example", publicContactVerified: false }, { type: "PHONE", phone: "+919876543210", publicContactVerified: false }] });
    expect(issues).toHaveLength(1);
    expect(issues[0].message).toMatch(/never shown/);
  });

  it("accepts a verified email on its own", () => {
    expect(getPublishIssues({ ...ok, applicationMethods: [{ type: "EMAIL", email: "hr@acme.example", publicContactVerified: true }] })).toEqual([]);
  });
});

describe("isMethodPublic", () => {
  it("always shows links, but only shows contacts that were verified", () => {
    expect(isMethodPublic({ type: "EXTERNAL_LINK", url: "https://a.example/x", publicContactVerified: false })).toBe(true);
    expect(isMethodPublic({ type: "EMAIL", email: "a@b.co", publicContactVerified: false })).toBe(false);
    expect(isMethodPublic({ type: "EMAIL", email: "a@b.co", publicContactVerified: true })).toBe(true);
    expect(isMethodPublic({ type: "PHONE", phone: null, publicContactVerified: true })).toBe(false);
  });
});
