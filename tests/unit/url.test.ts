import { describe, expect, it } from "vitest";
import { hostOf, isSafeExternalUrl, isValidPhone, normalizePhone, normalizeUrlKey, platformFromUrl, whatsappLink } from "@/lib/url";

describe("isSafeExternalUrl", () => {
  it.each([
    "https://careers.acme.com/jobs/1",
    "https://www.linkedin.com/jobs/view/3912345678?trk=abc",
    "https://in.indeed.com/viewjob?jk=abc123",
  ])("accepts %s", (url) => expect(isSafeExternalUrl(url)).toBe(true));

  it.each([
    ["javascript:alert(1)", "script scheme"],
    ["data:text/html,<script>alert(1)</script>", "data scheme"],
    ["http://acme.com/jobs", "plain http"],
    ["https://user:pass@acme.com/", "embedded credentials"],
    ["https://localhost/admin", "localhost"],
    ["https://127.0.0.1/", "IPv4 literal"],
    ["https://[::1]/", "IPv6 literal"],
    ["https://intranet/jobs", "single-label host"],
    ["https://printer.local/", ".local host"],
    ["//acme.com/jobs", "protocol-relative"],
    ["not a url", "garbage"],
    ["https://acme.com/" + "a".repeat(2100), "too long"],
  ])("rejects %s (%s)", (url) => expect(isSafeExternalUrl(url)).toBe(false));
});

describe("normalizeUrlKey", () => {
  it("treats LinkedIn URL variants as the same job", () => {
    const keys = [
      "https://www.linkedin.com/jobs/view/3912345678/",
      "https://in.linkedin.com/jobs/view/frontend-developer-at-acme-3912345678?trk=public_jobs&refId=xyz",
      "https://www.linkedin.com/jobs/collections/recommended/?currentJobId=3912345678",
    ].map(normalizeUrlKey);
    expect(new Set(keys).size).toBe(1);
    expect(keys[0]).toBe("linkedin.com/jobs/view/3912345678");
  });

  it("reduces Indeed links to the job key", () => {
    expect(normalizeUrlKey("https://in.indeed.com/viewjob?jk=abc123&from=serp&vjs=3")).toBe("indeed.com/viewjob?jk=abc123");
  });

  it("ignores scheme, www, fragments, trailing slashes and tracking parameters", () => {
    const a = normalizeUrlKey("http://www.acme.com/careers/dev/?utm_source=x&utm_medium=y#apply");
    const b = normalizeUrlKey("https://acme.com/careers/dev");
    expect(a).toBe(b);
  });

  it("keeps parameters that identify the job, in a stable order", () => {
    expect(normalizeUrlKey("https://acme.com/apply?id=7&lang=en")).toBe(normalizeUrlKey("https://acme.com/apply?lang=en&id=7"));
    expect(normalizeUrlKey("https://acme.com/apply?id=7")).not.toBe(normalizeUrlKey("https://acme.com/apply?id=8"));
  });

  it("returns null for empty or non-http input", () => {
    expect(normalizeUrlKey(null)).toBeNull();
    expect(normalizeUrlKey("")).toBeNull();
    expect(normalizeUrlKey("mailto:a@b.com")).toBeNull();
  });
});

describe("phone helpers", () => {
  it("normalises to digits with an optional leading +", () => {
    expect(normalizePhone("+91 98765-43210")).toBe("+919876543210");
    expect(normalizePhone("(080) 1234 5678")).toBe("08012345678");
  });
  it("validates length and characters", () => {
    expect(isValidPhone("+91 98765 43210")).toBe(true);
    expect(isValidPhone("12345")).toBe(false);
    expect(isValidPhone("call me maybe")).toBe(false);
  });
  it("builds WhatsApp links only when there is a country code", () => {
    expect(whatsappLink("+91 98765 43210", "Hi there")).toBe("https://wa.me/919876543210?text=Hi%20there");
    expect(whatsappLink("098765 43210")).toBeNull();
  });
});

describe("platformFromUrl / hostOf", () => {
  it("names well-known platforms", () => {
    expect(platformFromUrl("https://www.linkedin.com/jobs/view/1")).toBe("LinkedIn");
    expect(platformFromUrl("https://www.naukri.com/job-listings-x")).toBe("Naukri");
    expect(platformFromUrl("https://in.indeed.com/viewjob?jk=1")).toBe("Indeed");
    expect(platformFromUrl("https://careers.acme.com/1")).toBe("Company website");
  });
  it("extracts the host without www", () => {
    expect(hostOf("https://www.google.com/search?q=x")).toBe("google.com");
    expect(hostOf(null)).toBeNull();
  });
});
