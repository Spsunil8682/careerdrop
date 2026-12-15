import { describe, expect, it } from "vitest";
import { companyKey, escapeHtml, jaccard, slugify, titleTokens, truncate, uniqueStrings } from "@/lib/text";

describe("slugify", () => {
  it("makes URL-safe slugs", () => {
    expect(slugify("Frontend Developer — Acme & Co.")).toBe("frontend-developer-acme-and-co");
    expect(slugify("Node.js / React.js")).toBe("node-js-react-js");
    expect(slugify("Café Développeur")).toBe("cafe-developpeur");
    expect(slugify("   ")).toBe("");
  });
  it("respects the length limit without a trailing hyphen", () => {
    const s = slugify("a".repeat(30) + " " + "b".repeat(30), 31);
    expect(s.length).toBeLessThanOrEqual(31);
    expect(s.endsWith("-")).toBe(false);
  });
});

describe("companyKey", () => {
  it("ignores legal suffixes and punctuation", () => {
    expect(companyKey("Acme Technologies Pvt. Ltd.")).toBe(companyKey("Acme Technologies"));
    expect(companyKey("ACME  Technologies Private Limited")).toBe(companyKey("acme technologies"));
    expect(companyKey("Acme")).not.toBe(companyKey("Acme Labs"));
  });
});

describe("title similarity", () => {
  it("scores reordered or lightly changed titles highly", () => {
    expect(jaccard(titleTokens("Senior Frontend Developer"), titleTokens("Frontend Developer, Senior"))).toBe(1);
    expect(jaccard(titleTokens("Frontend Developer (React)"), titleTokens("Frontend Developer React"))).toBe(1);
  });
  it("scores genuinely different roles low", () => {
    expect(jaccard(titleTokens("Frontend Developer"), titleTokens("Backend Developer"))).toBeLessThan(0.8);
    expect(jaccard(titleTokens("Software Engineer"), titleTokens("Software Engineer II"))).toBeLessThan(0.8);
  });
});

describe("misc helpers", () => {
  it("escapes HTML", () => expect(escapeHtml(`<img src=x onerror="a('b')">&`)).toBe("&lt;img src=x onerror=&quot;a(&#39;b&#39;)&quot;&gt;&amp;"));
  it("truncates on whole text with an ellipsis", () => {
    expect(truncate("a  b   c", 20)).toBe("a b c");
    expect(truncate("x".repeat(50), 10)).toHaveLength(10);
  });
  it("de-duplicates case-insensitively, keeping the first spelling", () => expect(uniqueStrings(["React", "react ", "", "Node.js"])).toEqual(["React", "Node.js"]));
});
