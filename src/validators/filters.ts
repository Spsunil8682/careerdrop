import {
  EMPLOYMENT_TYPES,
  EXPERIENCE_BUCKETS,
  POSTED_WITHIN_OPTIONS,
  SALARY_FILTER_LPA,
  WORK_MODES,
  type EmploymentType,
  type ExperienceBucketId,
  type WorkMode,
} from "@/config/options";

export interface JobFilters {
  q?: string;
  category: string[];
  experience: ExperienceBucketId[];
  city?: string;
  skills: string[];
  /** Minimum salary in INR lakhs per annum. */
  salaryLpa?: number;
  workMode: WorkMode[];
  employmentType: EmploymentType[];
  /** Posted within this many days. */
  postedWithin?: number;
  source: string[];
  company?: string;
  page: number;
}

export const EMPTY_FILTERS: JobFilters = {
  category: [],
  experience: [],
  skills: [],
  workMode: [],
  employmentType: [],
  source: [],
  page: 1,
};

type Raw = Record<string, string | string[] | undefined> | URLSearchParams;

function get(raw: Raw, key: string): string[] {
  const value = raw instanceof URLSearchParams ? raw.getAll(key) : raw[key];
  const list = Array.isArray(value) ? value : value ? [value] : [];
  return list.flatMap((v) => v.split(",")).map((v) => v.trim()).filter(Boolean);
}

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const oneOf = <T extends string>(allowed: readonly T[], values: string[]): T[] =>
  [...new Set(values)].filter((v): v is T => (allowed as readonly string[]).includes(v));
const slugs = (values: string[]) => [...new Set(values.filter((v) => v.length <= 80 && SLUG.test(v)))].slice(0, 20);

/**
 * Turns untrusted URL parameters into a valid filter object. Invalid values are dropped, so a
 * hand-edited URL never errors; it just shows broader results.
 */
export function parseJobFilters(raw: Raw): JobFilters {
  const q = get(raw, "q").join(" ").replace(/\s+/g, " ").trim().slice(0, 100);
  const salary = Number.parseInt(get(raw, "salary")[0] ?? "", 10);
  const posted = Number.parseInt(get(raw, "posted")[0] ?? "", 10);
  const page = Number.parseInt(get(raw, "page")[0] ?? "1", 10);
  const city = get(raw, "city")[0];
  const company = get(raw, "company")[0];

  return {
    q: q || undefined,
    category: slugs(get(raw, "category")),
    experience: oneOf(EXPERIENCE_BUCKETS.map((b) => b.id), get(raw, "experience")),
    city: city && SLUG.test(city) && city.length <= 80 ? city : undefined,
    skills: slugs(get(raw, "skills")),
    salaryLpa: (SALARY_FILTER_LPA as readonly number[]).includes(salary) ? salary : undefined,
    workMode: oneOf(WORK_MODES, get(raw, "workMode").map((v) => v.toUpperCase())),
    employmentType: oneOf(EMPLOYMENT_TYPES, get(raw, "type").map((v) => v.toUpperCase())),
    postedWithin: POSTED_WITHIN_OPTIONS.some((o) => o.value === posted) ? posted : undefined,
    source: slugs(get(raw, "source")),
    company: company && SLUG.test(company) ? company : undefined,
    page: Number.isFinite(page) && page > 0 ? Math.min(page, 500) : 1,
  };
}

/** Query string for a filter object. Empty values are omitted; the inverse of `parseJobFilters`. */
export function filtersToSearchParams(f: Partial<JobFilters>): URLSearchParams {
  const p = new URLSearchParams();
  if (f.q) p.set("q", f.q);
  if (f.category?.length) p.set("category", f.category.join(","));
  if (f.experience?.length) p.set("experience", f.experience.join(","));
  if (f.city) p.set("city", f.city);
  if (f.skills?.length) p.set("skills", f.skills.join(","));
  if (f.salaryLpa) p.set("salary", String(f.salaryLpa));
  if (f.workMode?.length) p.set("workMode", f.workMode.map((v) => v.toLowerCase()).join(","));
  if (f.employmentType?.length) p.set("type", f.employmentType.map((v) => v.toLowerCase()).join(","));
  if (f.postedWithin) p.set("posted", String(f.postedWithin));
  if (f.source?.length) p.set("source", f.source.join(","));
  if (f.company) p.set("company", f.company);
  if (f.page && f.page > 1) p.set("page", String(f.page));
  return p;
}

export function activeFilterCount(f: JobFilters): number {
  return (
    f.category.length + f.experience.length + f.skills.length + f.workMode.length +
    f.employmentType.length + f.source.length +
    (f.city ? 1 : 0) + (f.salaryLpa ? 1 : 0) + (f.postedWithin ? 1 : 0) + (f.company ? 1 : 0)
  );
}
