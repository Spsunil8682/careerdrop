import { describe, expect, it } from "vitest";
import { activeFilterCount, filtersToSearchParams, parseJobFilters } from "@/validators/filters";

describe("parseJobFilters", () => {
  it("parses valid filters", () => {
    const f = parseJobFilters({
      q: "  react   developer ", category: "frontend-development,node-js", experience: "fresher,2-5",
      city: "bengaluru", skills: "react,typescript", salary: "10", workMode: "remote,hybrid", type: "full_time",
      posted: "7", source: "linkedin", page: "3",
    });
    expect(f).toMatchObject({
      q: "react developer", category: ["frontend-development", "node-js"], experience: ["fresher", "2-5"],
      city: "bengaluru", skills: ["react", "typescript"], salaryLpa: 10, workMode: ["REMOTE", "HYBRID"],
      employmentType: ["FULL_TIME"], postedWithin: 7, source: ["linkedin"], page: 3,
    });
  });

  it("silently drops invalid values instead of failing", () => {
    const f = parseJobFilters({
      category: "Not A Slug!,ok-slug", experience: "20+,fresher", workMode: "moon", type: "forever",
      salary: "7", posted: "5", page: "-4", city: "<script>", q: "x".repeat(500),
    });
    expect(f.category).toEqual(["ok-slug"]);
    expect(f.experience).toEqual(["fresher"]);
    expect(f.workMode).toEqual([]);
    expect(f.employmentType).toEqual([]);
    expect(f.salaryLpa).toBeUndefined();
    expect(f.postedWithin).toBeUndefined();
    expect(f.page).toBe(1);
    expect(f.city).toBeUndefined();
    expect(f.q).toHaveLength(100);
  });

  it("accepts repeated parameters and URLSearchParams", () => {
    const f = parseJobFilters(new URLSearchParams("category=a&category=b&page=2"));
    expect(f.category).toEqual(["a", "b"]);
    expect(f.page).toBe(2);
  });

  it("caps the page number", () => expect(parseJobFilters({ page: "999999" }).page).toBe(500));
});

describe("filtersToSearchParams", () => {
  it("round-trips through parseJobFilters", () => {
    const original = parseJobFilters({ q: "node", category: "node-js", experience: "0-2", workMode: "remote", type: "internship", posted: "3", salary: "6", page: "2" });
    const again = parseJobFilters(filtersToSearchParams(original));
    expect(again).toEqual(original);
  });
  it("omits empty values and page 1", () => expect(filtersToSearchParams({ q: "", category: [], page: 1 }).toString()).toBe(""));
});

describe("activeFilterCount", () => {
  it("counts every active filter except search and page", () => {
    expect(activeFilterCount(parseJobFilters({ q: "x", category: "a,b", workMode: "remote", salary: "10", page: "2" }))).toBe(4);
  });
});
