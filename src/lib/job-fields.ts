import { createHash } from "node:crypto";
import type { SalaryPeriod, WorkMode } from "@/config/options";
import { companyKey, normalizeKey, slugify } from "./text";
import { toAnnualInr } from "./salary";
import { normalizeUrlKey } from "./url";

export function locationKey(job: { citySlug?: string | null; workMode: WorkMode | string }): string {
  return job.citySlug ?? (job.workMode === "REMOTE" ? "remote" : "");
}

/** Stable hash of company + title + place. Two listings with the same fingerprint are the same job. */
export function computeFingerprint(job: {
  companyName: string;
  title: string;
  citySlug?: string | null;
  workMode: WorkMode | string;
}): string {
  const parts = [companyKey(job.companyName), normalizeKey(job.title), locationKey(job)];
  return createHash("sha1").update(parts.join("|")).digest("hex");
}

export interface DerivedInput {
  title: string;
  companyName: string;
  categoryName?: string | null;
  skills: string[];
  location?: string | null;
  city?: string | null;
  state?: string | null;
  workMode: WorkMode;
  sourceUrl?: string | null;
  salaryMin?: number | null;
  salaryMax?: number | null;
  salaryCurrency?: string | null;
  salaryPeriod?: SalaryPeriod | null;
  originalPostedAt?: Date | null;
  publishedAt?: Date | null;
}

/** Columns that are computed from other columns and must be kept in sync on every save. */
export function deriveJobFields(input: DerivedInput) {
  const citySlug = input.city ? slugify(input.city, 60) || null : null;
  return {
    citySlug,
    fingerprint: computeFingerprint({ companyName: input.companyName, title: input.title, citySlug, workMode: input.workMode }),
    sourceUrlKey: normalizeUrlKey(input.sourceUrl),
    salaryMinAnnualInr: toAnnualInr(input.salaryMin, input.salaryCurrency, input.salaryPeriod),
    salaryMaxAnnualInr: toAnnualInr(input.salaryMax, input.salaryCurrency, input.salaryPeriod),
    searchText: [input.title, input.companyName, input.categoryName, ...input.skills, input.location, input.city, input.state]
      .filter(Boolean)
      .join(" ")
      .toLowerCase(),
    postedAt: input.originalPostedAt ?? input.publishedAt ?? null,
  };
}

/** `title-company`, unique via a numeric suffix. `exists` checks the database. */
export async function generateSlug(
  title: string,
  company: string,
  exists: (slug: string) => Promise<boolean>,
): Promise<string> {
  const base = slugify(`${title} ${company}`, 70) || "job";
  if (!(await exists(base))) return base;
  for (let i = 2; i <= 20; i++) {
    const candidate = `${base}-${i}`;
    if (!(await exists(candidate))) return candidate;
  }
  return `${base}-${createHash("sha1").update(`${base}${Date.now()}${Math.random()}`).digest("hex").slice(0, 6)}`;
}
