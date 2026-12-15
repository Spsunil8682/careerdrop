import type { Prisma } from "@/generated/prisma/client";
import { JOBS_PAGE_SIZE, EXPERIENCE_BUCKETS, type JobStatus } from "@/config/options";
import { db, type Db } from "@/lib/db";
import type { JobFilters } from "@/validators/filters";

export const jobCardInclude = {
  company: { select: { id: true, name: true, slug: true, logoUrl: true, websiteUrl: true } },
  category: { select: { id: true, name: true, slug: true } },
  source: { select: { id: true, name: true, slug: true } },
  skills: { select: { skill: { select: { name: true, slug: true } } } },
} satisfies Prisma.JobInclude;

export const jobDetailInclude = {
  ...jobCardInclude,
  company: { select: { id: true, name: true, slug: true, logoUrl: true, websiteUrl: true, description: true } },
  applicationMethods: { orderBy: { sortOrder: "asc" } },
} satisfies Prisma.JobInclude;

export type JobCardRow = Prisma.JobGetPayload<{ include: typeof jobCardInclude }>;
export type JobDetailRow = Prisma.JobGetPayload<{ include: typeof jobDetailInclude }>;

/** Landing-page scopes layered on top of the user's filters. */
export type JobScope = "fresher" | "internship";
export type JobQuery = JobFilters & { scope?: JobScope };

const live = (now: Date): Prisma.JobWhereInput[] => [
  { status: "PUBLISHED" },
  { OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] },
];

/** Builds the Prisma filter for the public listing. Only live (published, not past deadline) jobs. */
export function buildPublicWhere(f: JobQuery, now: Date): Prisma.JobWhereInput {
  const and: Prisma.JobWhereInput[] = [...live(now)];

  for (const term of (f.q ?? "").toLowerCase().split(/\s+/).filter(Boolean)) {
    and.push({ searchText: { contains: term, mode: "insensitive" } });
  }
  if (f.category.length) and.push({ category: { slug: { in: f.category } } });
  if (f.city) and.push({ citySlug: f.city });
  if (f.company) and.push({ company: { slug: f.company } });
  if (f.workMode.length) and.push({ workMode: { in: f.workMode } });
  if (f.employmentType.length) and.push({ employmentType: { in: f.employmentType } });
  if (f.source.length) and.push({ source: { slug: { in: f.source } } });
  // A job must have every selected skill.
  for (const slug of f.skills) and.push({ skills: { some: { skill: { slug } } } });

  if (f.experience.length) {
    const ranges = EXPERIENCE_BUCKETS.filter((b) => f.experience.includes(b.id));
    and.push({
      OR: ranges.map((b) => ({
        experienceMin: { not: null, lte: b.max },
        OR: [{ experienceMax: null }, { experienceMax: { gte: b.min } }],
      })),
    });
  }
  if (f.salaryLpa) {
    const floor = f.salaryLpa * 100_000;
    and.push({ OR: [{ salaryMaxAnnualInr: { gte: floor } }, { salaryMaxAnnualInr: null, salaryMinAnnualInr: { gte: floor } }] });
  }
  if (f.postedWithin) {
    and.push({ postedAt: { gte: new Date(now.getTime() - f.postedWithin * 86_400_000) } });
  }
  if (f.scope === "fresher") {
    and.push({
      OR: [
        { category: { slug: "fresher-jobs" } },
        { experienceMin: 0, experienceMax: { lte: 1 } },
      ],
    });
  }
  if (f.scope === "internship") {
    and.push({ OR: [{ employmentType: "INTERNSHIP" }, { category: { slug: "internships" } }] });
  }
  return { AND: and };
}

export async function listPublic(f: JobQuery, now: Date, pageSize = JOBS_PAGE_SIZE) {
  const where = buildPublicWhere(f, now);
  const total = await db.job.count({ where });
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(f.page, totalPages);
  const items = await db.job.findMany({
    where,
    include: jobCardInclude,
    orderBy: [{ postedAt: { sort: "desc", nulls: "last" } }, { id: "desc" }],
    skip: (page - 1) * pageSize,
    take: pageSize,
  });
  return { items, total, page, pageSize, totalPages };
}

export function listFeatured(limit: number, now: Date) {
  return db.job.findMany({
    where: { AND: [...live(now), { isFeatured: true }] },
    include: jobCardInclude,
    orderBy: [{ postedAt: { sort: "desc", nulls: "last" } }, { id: "desc" }],
    take: limit,
  });
}

export function countLive(now: Date, extra?: Prisma.JobWhereInput) {
  return db.job.count({ where: { AND: [...live(now), ...(extra ? [extra] : [])] } });
}

/** Jobs that are live or expired (expired pages stay reachable with a notice). */
export function findBySlug(slug: string) {
  return db.job.findFirst({
    where: { slug, status: { in: ["PUBLISHED", "EXPIRED"] } },
    include: jobDetailInclude,
  });
}

export function listRelated(job: { id: string; categoryId: string | null; companyId: string }, limit: number, now: Date) {
  return db.job.findMany({
    where: {
      AND: [
        ...live(now),
        { id: { not: job.id } },
        { OR: [...(job.categoryId ? [{ categoryId: job.categoryId }] : []), { companyId: job.companyId }] },
      ],
    },
    include: jobCardInclude,
    orderBy: [{ postedAt: { sort: "desc", nulls: "last" } }],
    take: limit,
  });
}

export async function filterOptions(now: Date) {
  const where: Prisma.JobWhereInput = { AND: live(now) };
  const [cities, skills, sources, categories] = await Promise.all([
    db.job.groupBy({ by: ["city", "citySlug"], where: { AND: [...live(now), { citySlug: { not: null } }] }, _count: { _all: true }, orderBy: { _count: { citySlug: "desc" } }, take: 30 }),
    db.jobSkill.groupBy({ by: ["skillId"], where: { job: where }, _count: { _all: true }, orderBy: { _count: { skillId: "desc" } }, take: 40 }),
    db.jobSource.findMany({ where: { isActive: true, jobs: { some: where } }, select: { name: true, slug: true }, orderBy: { name: "asc" } }),
    db.category.findMany({ where: { isActive: true }, select: { name: true, slug: true }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }),
  ]);
  const skillRows = await db.skill.findMany({ where: { id: { in: skills.map((s) => s.skillId) } }, select: { id: true, name: true, slug: true } });
  const skillById = new Map(skillRows.map((s) => [s.id, s]));
  return {
    categories,
    sources,
    cities: cities.filter((c) => c.city && c.citySlug).map((c) => ({ name: c.city!, slug: c.citySlug!, count: c._count._all })),
    skills: skills.flatMap((s) => {
      const row = skillById.get(s.skillId);
      return row ? [{ name: row.name, slug: row.slug, count: s._count._all }] : [];
    }),
  };
}

export function sitemapEntries(now: Date) {
  return db.job.findMany({
    where: { AND: [...live(now), { isDemo: false }] },
    select: { slug: true, updatedAt: true },
    orderBy: { postedAt: { sort: "desc", nulls: "last" } },
    take: 45_000,
  });
}

export async function citiesWithJobs(now: Date) {
  const rows = await db.job.groupBy({
    by: ["city", "citySlug"],
    where: { AND: [...live(now), { citySlug: { not: null } }, { isDemo: false }] },
    _count: { _all: true },
    orderBy: { _count: { citySlug: "desc" } },
  });
  return rows.filter((r) => r.city && r.citySlug).map((r) => ({ name: r.city!, slug: r.citySlug!, count: r._count._all }));
}

/* ── Admin reads ── */

export interface AdminJobFilter {
  q?: string;
  status?: JobStatus;
  categoryId?: string;
  sourceId?: string;
  featured?: boolean;
  page: number;
  pageSize?: number;
}

export async function listAdmin(f: AdminJobFilter) {
  const pageSize = f.pageSize ?? 25;
  const where: Prisma.JobWhereInput = {
    status: f.status,
    categoryId: f.categoryId,
    sourceId: f.sourceId,
    isFeatured: f.featured,
    ...(f.q
      ? { OR: [{ title: { contains: f.q, mode: "insensitive" } }, { company: { name: { contains: f.q, mode: "insensitive" } } }, { slug: { contains: f.q.toLowerCase() } }] }
      : {}),
  };
  const [total, items] = await Promise.all([
    db.job.count({ where }),
    db.job.findMany({
      where,
      include: { company: { select: { name: true } }, category: { select: { name: true, slug: true } }, source: { select: { name: true, slug: true } } },
      orderBy: [{ updatedAt: "desc" }],
      skip: (f.page - 1) * pageSize,
      take: pageSize,
    }),
  ]);
  return { items, total, page: f.page, pageSize, totalPages: Math.max(1, Math.ceil(total / pageSize)) };
}

export const findByIdFull = (id: string, c: Db = db) =>
  c.job.findUnique({
    where: { id },
    include: {
      company: true,
      category: true,
      source: true,
      skills: { select: { skill: { select: { id: true, name: true, slug: true } } } },
      applicationMethods: { orderBy: { sortOrder: "asc" } },
    },
  });
export type JobFullRow = NonNullable<Awaited<ReturnType<typeof findByIdFull>>>;

export const statusCounts = async () => {
  const rows = await db.job.groupBy({ by: ["status"], _count: { _all: true } });
  return Object.fromEntries(rows.map((r) => [r.status, r._count._all])) as Partial<Record<JobStatus, number>>;
};

/* ── Duplicate detection ── */

export function findDuplicateCandidates(
  input: { sourceUrlKey: string | null; fingerprint: string; companyId: string; excludeId?: string; since: Date },
  c: Db = db,
) {
  return c.job.findMany({
    where: {
      id: input.excludeId ? { not: input.excludeId } : undefined,
      status: { not: "ARCHIVED" },
      OR: [
        ...(input.sourceUrlKey ? [{ sourceUrlKey: input.sourceUrlKey }] : []),
        { fingerprint: input.fingerprint },
        { companyId: input.companyId, createdAt: { gte: input.since } },
      ],
    },
    select: {
      id: true, slug: true, title: true, status: true, sourceUrlKey: true, fingerprint: true,
      citySlug: true, workMode: true, createdAt: true, company: { select: { name: true } },
    },
    take: 50,
  });
}

/* ── Writes ── */

export const slugExists = async (slug: string, c: Db = db) => (await c.job.count({ where: { slug } })) > 0;

export function createJobRow(data: Prisma.JobUncheckedCreateInput, c: Db = db) {
  return c.job.create({ data });
}

export function updateJobRow(id: string, data: Prisma.JobUncheckedUpdateInput, c: Db = db) {
  return c.job.update({ where: { id }, data });
}

export const deleteJobRow = (id: string, c: Db = db) => c.job.delete({ where: { id } });

export async function replaceSkills(jobId: string, skillIds: string[], c: Db = db) {
  await c.jobSkill.deleteMany({ where: { jobId } });
  if (skillIds.length) await c.jobSkill.createMany({ data: skillIds.map((skillId) => ({ jobId, skillId })), skipDuplicates: true });
}

export async function replaceApplicationMethods(
  jobId: string,
  methods: Omit<Prisma.JobApplicationMethodUncheckedCreateInput, "jobId">[],
  c: Db = db,
) {
  await c.jobApplicationMethod.deleteMany({ where: { jobId } });
  if (methods.length) await c.jobApplicationMethod.createMany({ data: methods.map((m, i) => ({ ...m, jobId, sortOrder: i })) });
}

/** Marks published jobs whose deadline has passed as expired. Returns what changed. */
export async function expireOverdue(now: Date, c: Db = db) {
  const due = await c.job.findMany({
    where: { status: "PUBLISHED", expiresAt: { lte: now } },
    select: { id: true, slug: true },
  });
  if (due.length === 0) return [];
  await c.job.updateMany({
    where: { id: { in: due.map((j) => j.id) }, status: "PUBLISHED" },
    data: { status: "EXPIRED", expiredAt: now },
  });
  return due;
}
