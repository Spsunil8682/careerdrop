import type { SalaryPeriod } from "@/config/options";

const YEAR_FACTOR: Record<SalaryPeriod, number> = { YEAR: 1, MONTH: 12, DAY: 260, HOUR: 2080 };

/** Normalises an INR amount to per-year. Other currencies are not converted, so they return null. */
export function toAnnualInr(
  amount: number | null | undefined,
  currency: string | null | undefined,
  period: SalaryPeriod | null | undefined,
): number | null {
  if (amount == null || currency?.toUpperCase() !== "INR" || !period) return null;
  return Math.round(amount * YEAR_FACTOR[period]);
}

function trim(n: number): string {
  return Number(n.toFixed(2)).toString();
}

export interface SalaryInput {
  salaryMin: number | null;
  salaryMax: number | null;
  salaryCurrency: string | null;
  salaryPeriod: SalaryPeriod | null;
}

/** "₹12–18 LPA", "₹40,000–60,000 / month", "USD 90,000–120,000 / year". Null when no salary is stated. */
export function formatSalary(s: SalaryInput): string | null {
  const { salaryMin: min, salaryMax: max, salaryCurrency: cur, salaryPeriod: period } = s;
  if ((min == null && max == null) || !cur || !period) return null;
  const lo = min ?? max!;
  const hi = max ?? min!;

  if (cur.toUpperCase() === "INR" && period === "YEAR" && lo >= 100_000) {
    const a = trim(lo / 100_000);
    const b = trim(hi / 100_000);
    return a === b ? `₹${a} LPA` : `₹${a}–${b} LPA`;
  }
  const inr = cur.toUpperCase() === "INR";
  // Lakh grouping (1,20,000) is only for rupees; everything else uses international grouping.
  const fmt = (n: number) => n.toLocaleString(inr ? "en-IN" : "en-US");
  const symbol = inr ? "₹" : `${cur.toUpperCase()} `;
  const range = lo === hi ? fmt(lo) : `${fmt(lo)}–${fmt(hi)}`;
  return `${symbol}${range} / ${period.toLowerCase()}`;
}

export function formatExperience(min: number | null, max: number | null): string | null {
  if (min == null && max == null) return null;
  if (max === 0 || (min === 0 && max == null)) return "Fresher";
  if (min != null && max != null) return min === max ? `${min} years` : `${min}–${max} years`;
  if (min != null) return `${min}+ years`;
  return `Up to ${max} years`;
}
