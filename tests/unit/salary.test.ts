import { describe, expect, it } from "vitest";
import { formatExperience, formatSalary, toAnnualInr } from "@/lib/salary";

describe("toAnnualInr", () => {
  it("normalises INR amounts to a year", () => {
    expect(toAnnualInr(1_200_000, "INR", "YEAR")).toBe(1_200_000);
    expect(toAnnualInr(50_000, "inr", "MONTH")).toBe(600_000);
    expect(toAnnualInr(1000, "INR", "DAY")).toBe(260_000);
  });
  it("does not convert other currencies or invent values", () => {
    expect(toAnnualInr(100_000, "USD", "YEAR")).toBeNull();
    expect(toAnnualInr(null, "INR", "YEAR")).toBeNull();
    expect(toAnnualInr(100, "INR", null)).toBeNull();
  });
});

describe("formatSalary", () => {
  const s = (salaryMin: number | null, salaryMax: number | null, salaryCurrency: string | null, salaryPeriod: "YEAR" | "MONTH" | "HOUR" | null) => ({ salaryMin, salaryMax, salaryCurrency, salaryPeriod });
  it("uses LPA for yearly rupee salaries", () => {
    expect(formatSalary(s(1_200_000, 1_800_000, "INR", "YEAR"))).toBe("₹12–18 LPA");
    expect(formatSalary(s(1_250_000, 1_250_000, "INR", "YEAR"))).toBe("₹12.5 LPA");
    expect(formatSalary(s(null, 2_400_000, "INR", "YEAR"))).toBe("₹24 LPA");
  });
  it("formats monthly and foreign salaries", () => {
    expect(formatSalary(s(40_000, 60_000, "INR", "MONTH"))).toBe("₹40,000–60,000 / month");
    expect(formatSalary(s(90_000, 120_000, "USD", "YEAR"))).toBe("USD 90,000–120,000 / year");
  });
  it("returns null when no salary is stated", () => {
    expect(formatSalary(s(null, null, null, null))).toBeNull();
    expect(formatSalary(s(100, 200, null, null))).toBeNull();
  });
});

describe("formatExperience", () => {
  it.each([
    [0, 0, "Fresher"],
    [0, null, "Fresher"],
    [2, 5, "2–5 years"],
    [3, 3, "3 years"],
    [5, null, "5+ years"],
    [null, 2, "Up to 2 years"],
    [null, null, null],
  ])("%s–%s → %s", (min, max, expected) => expect(formatExperience(min, max)).toBe(expected));
});
