import { CATEGORIES, EXPERIENCE_LEVELS, JOBS_PAGE_SIZE, isOneOf } from "./constants";
import type { Job, JobFilters, Paginated } from "@/types/job";

type RawParams = Record<string, string | string[] | undefined>;

function list(value: string | string[] | undefined): string[] {
  if (!value) return [];
  return (Array.isArray(value) ? value : [value])
    .flatMap((v) => v.split(","))
    .map((v) => v.trim())
    .filter(Boolean);
}

/** Turns untrusted URL search params into a validated filter object. */
export function parseJobFilters(params: RawParams): JobFilters {
  const q = list(params.q)[0]?.slice(0, 100);
  const page = Number.parseInt(list(params.page)[0] ?? "1", 10);
  return {
    q: q || undefined,
    categories: list(params.category).filter((v) => isOneOf(CATEGORIES, v)),
    experience: list(params.experience).filter((v) =>
      isOneOf(EXPERIENCE_LEVELS, v),
    ),
    page: Number.isFinite(page) && page > 0 ? page : 1,
  };
}

/** Builds a /jobs URL from filters, omitting empty values. */
export function jobsHref(filters: JobFilters): string {
  const params = new URLSearchParams();
  if (filters.q) params.set("q", filters.q);
  if (filters.categories?.length)
    params.set("category", filters.categories.join(","));
  if (filters.experience?.length)
    params.set("experience", filters.experience.join(","));
  if (filters.page && filters.page > 1) params.set("page", String(filters.page));
  const qs = params.toString();
  return qs ? `/jobs?${qs}` : "/jobs";
}

export function sortNewest(jobs: Job[]): Job[] {
  return [...jobs].sort((a, b) => b.postedAt.localeCompare(a.postedAt));
}

/** Search (title, company, location — every word must match), filter, sort newest, paginate. */
export function queryJobs(
  jobs: Job[],
  filters: JobFilters,
  pageSize = JOBS_PAGE_SIZE,
): Paginated<Job> {
  const words = (filters.q ?? "").toLowerCase().split(/\s+/).filter(Boolean);
  const matched = jobs.filter((job) => {
    if (filters.categories?.length && !filters.categories.includes(job.category))
      return false;
    if (filters.experience?.length && !filters.experience.includes(job.experience))
      return false;
    if (words.length) {
      const haystack =
        `${job.title} ${job.company.name} ${job.location}`.toLowerCase();
      if (!words.every((w) => haystack.includes(w))) return false;
    }
    return true;
  });

  const sorted = sortNewest(matched);
  const totalPages = Math.max(1, Math.ceil(sorted.length / pageSize));
  const page = Math.min(filters.page ?? 1, totalPages);
  return {
    items: sorted.slice((page - 1) * pageSize, page * pageSize),
    total: sorted.length,
    page,
    pageSize,
    totalPages,
  };
}
