/**
 * Cached read functions for public pages. Each is tagged so admin and API changes can expire
 * exactly the data they touched (see `invalidate` in lib/cache.ts). They return plain,
 * serialisable objects built by the DTO mappers, so private fields can never leak into the cache.
 */
import { cacheLife, cacheTag } from "next/cache";
import { TAGS } from "@/lib/cache";
import { toPublicJob, toPublicJobDetail } from "@/lib/job-dto";
import * as catalog from "@/repositories/catalog.repository";
import * as jobs from "@/repositories/job.repository";
import * as settings from "@/repositories/settings.repository";
import { EMPTY_FILTERS } from "@/validators/filters";

export async function getJobList(query: jobs.JobQuery) {
  "use cache";
  cacheTag(TAGS.jobs);
  cacheLife({ stale: 60, revalidate: 120, expire: 3600 });
  const result = await jobs.listPublic(query, new Date());
  return { ...result, items: result.items.map(toPublicJob) };
}

export async function getJobBySlug(slug: string) {
  "use cache";
  cacheTag(TAGS.job(slug), TAGS.jobs);
  cacheLife({ stale: 120, revalidate: 300, expire: 86_400 });
  const row = await jobs.findBySlug(slug);
  return row ? toPublicJobDetail(row) : null;
}

export async function getRelatedJobs(job: { id: string; categoryId: string | null; companyId: string }) {
  "use cache";
  cacheTag(TAGS.jobs);
  cacheLife({ stale: 300, revalidate: 600, expire: 86_400 });
  return (await jobs.listRelated(job, 4, new Date())).map(toPublicJob);
}

/** Ids needed to find related jobs; cached under the job's own tag. */
export async function getJobRelationKeys(slug: string) {
  "use cache";
  cacheTag(TAGS.job(slug), TAGS.jobs);
  cacheLife({ stale: 120, revalidate: 300, expire: 86_400 });
  const row = await jobs.findBySlug(slug);
  return row ? { id: row.id, categoryId: row.categoryId, companyId: row.companyId } : null;
}

export async function getFilterOptions() {
  "use cache";
  cacheTag(TAGS.jobs, TAGS.catalog);
  cacheLife({ stale: 300, revalidate: 600, expire: 86_400 });
  return jobs.filterOptions(new Date());
}

export async function getCategoriesWithCounts() {
  "use cache";
  cacheTag(TAGS.jobs, TAGS.catalog);
  cacheLife({ stale: 300, revalidate: 600, expire: 86_400 });
  return (await catalog.categoriesWithJobCounts(new Date())).map((c) => ({
    id: c.id, name: c.name, slug: c.slug, description: c.description, jobCount: c.jobCount,
  }));
}

export async function getCategory(slug: string) {
  "use cache";
  cacheTag(TAGS.catalog);
  cacheLife({ stale: 300, revalidate: 600, expire: 86_400 });
  const c = await catalog.getCategoryBySlug(slug);
  return c && c.isActive
    ? { name: c.name, slug: c.slug, description: c.description, intro: c.intro, seoTitle: c.seoTitle, seoDescription: c.seoDescription }
    : null;
}

export async function getHomeData() {
  "use cache";
  cacheTag(TAGS.jobs, TAGS.catalog);
  cacheLife({ stale: 60, revalidate: 120, expire: 3600 });
  const now = new Date();
  const base = EMPTY_FILTERS;
  const [latest, featured, remote, fresher, internships, companies, liveJobs, companyCount, remoteCount] = await Promise.all([
    jobs.listPublic({ ...base }, now, 9),
    jobs.listFeatured(6, now),
    jobs.listPublic({ ...base, workMode: ["REMOTE"] }, now, 6),
    jobs.listPublic({ ...base, scope: "fresher" }, now, 6),
    jobs.listPublic({ ...base, scope: "internship" }, now, 6),
    catalog.recentCompaniesWithJobs(8, now),
    jobs.countLive(now),
    catalog.recentCompaniesWithJobs(1000, now).then((c) => c.length),
    jobs.countLive(now, { workMode: "REMOTE" }),
  ]);
  return {
    stats: { liveJobs, companies: companyCount, remoteJobs: remoteCount },
    latest: latest.items.map(toPublicJob),
    featured: featured.map(toPublicJob),
    remote: remote.items.map(toPublicJob),
    fresher: fresher.items.map(toPublicJob),
    internships: internships.items.map(toPublicJob),
    companies: companies.map((c) => ({ name: c.name, slug: c.slug, logoUrl: c.logoUrl, jobCount: c._count.jobs })),
  };
}

export async function getCommunityLinks() {
  "use cache";
  cacheTag(TAGS.settings);
  cacheLife({ stale: 300, revalidate: 600, expire: 86_400 });
  const s = await settings.getSettings();
  return { whatsapp: s.whatsappChannelUrl, telegram: s.telegramChannelUrl };
}

export async function getContactEmail() {
  "use cache";
  cacheTag(TAGS.settings);
  cacheLife({ stale: 300, revalidate: 3600, expire: 86_400 });
  return (await settings.getSettings()).contactEmail;
}

export async function getSitemapData() {
  "use cache";
  cacheTag(TAGS.jobs, TAGS.catalog);
  cacheLife({ stale: 300, revalidate: 900, expire: 86_400 });
  const now = new Date();
  const [entries, categories, cities] = await Promise.all([jobs.sitemapEntries(now), catalog.listCategories(true), jobs.citiesWithJobs(now)]);
  return {
    jobs: entries,
    categories: categories.map((c) => c.slug),
    cities: cities.map((c) => c.slug),
  };
}

export async function getTopCities(limit = 12) {
  "use cache";
  cacheTag(TAGS.jobs);
  cacheLife({ stale: 300, revalidate: 900, expire: 86_400 });
  return (await jobs.citiesWithJobs(new Date())).slice(0, limit);
}

/** Display name for a city landing page, taken from jobs that use it. */
export async function getCityName(slug: string) {
  "use cache";
  cacheTag(TAGS.jobs);
  cacheLife({ stale: 300, revalidate: 900, expire: 86_400 });
  return (await jobs.citiesWithJobs(new Date())).find((c) => c.slug === slug) ?? null;
}

/** Slugs of the newest jobs, used to prerender detail pages at build time. */
export async function getTopJobSlugs(limit: number) {
  "use cache";
  cacheTag(TAGS.jobs);
  cacheLife({ stale: 300, revalidate: 900, expire: 86_400 });
  return (await jobs.sitemapEntries(new Date())).slice(0, limit).map((e) => e.slug);
}
