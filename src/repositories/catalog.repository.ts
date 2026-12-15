import { db, type Db } from "@/lib/db";
import { slugify, normalizeKey, companyKey } from "@/lib/text";

/* ── Companies ── */

export async function upsertCompanyByName(
  input: { name: string; websiteUrl?: string | null; logoUrl?: string | null },
  c: Db = db,
) {
  const nameKey = companyKey(input.name) || normalizeKey(input.name);
  const existing = await c.company.findUnique({ where: { nameKey } });
  if (existing) {
    // Fill in missing details, but never overwrite what an admin already set.
    const patch = {
      websiteUrl: existing.websiteUrl ?? input.websiteUrl ?? undefined,
      logoUrl: existing.logoUrl ?? input.logoUrl ?? undefined,
    };
    if (patch.websiteUrl || patch.logoUrl) return c.company.update({ where: { id: existing.id }, data: patch });
    return existing;
  }
  let slug = slugify(input.name, 50) || "company";
  if (await c.company.findUnique({ where: { slug } })) slug = `${slug}-${nameKey.slice(0, 4)}${Date.now().toString(36).slice(-3)}`;
  try {
    return await c.company.create({
      data: { name: input.name, slug, nameKey, websiteUrl: input.websiteUrl, logoUrl: input.logoUrl },
    });
  } catch (error) {
    // Two requests creating the same company at once: use the one that won.
    const winner = await c.company.findUnique({ where: { nameKey } });
    if (winner) return winner;
    throw error;
  }
}

export const listCompanies = (search?: string) =>
  db.company.findMany({
    where: search ? { name: { contains: search, mode: "insensitive" } } : undefined,
    orderBy: { name: "asc" },
    include: { _count: { select: { jobs: true } } },
  });

export const getCompany = (id: string) => db.company.findUnique({ where: { id } });
export const getCompanyBySlug = (slug: string) => db.company.findUnique({ where: { slug } });

export const updateCompany = (id: string, data: Record<string, unknown>) =>
  db.company.update({ where: { id }, data });

/** Companies with at least one live job, newest first. */
export function recentCompaniesWithJobs(limit: number, now: Date) {
  return db.company.findMany({
    where: {
      jobs: { some: { status: "PUBLISHED", OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] } },
    },
    orderBy: { createdAt: "desc" },
    take: limit,
    select: {
      id: true,
      name: true,
      slug: true,
      logoUrl: true,
      _count: { select: { jobs: { where: { status: "PUBLISHED" } } } },
    },
  });
}

/* ── Categories ── */

export const listCategories = (activeOnly = false) =>
  db.category.findMany({
    where: activeOnly ? { isActive: true } : undefined,
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
  });

export const getCategoryBySlug = (slug: string, c: Db = db) => c.category.findUnique({ where: { slug } });
export const getCategory = (id: string) => db.category.findUnique({ where: { id } });

export async function categoriesWithJobCounts(now: Date) {
  const [categories, counts] = await Promise.all([
    listCategories(true),
    db.job.groupBy({
      by: ["categoryId"],
      where: { status: "PUBLISHED", OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] },
      _count: { _all: true },
    }),
  ]);
  const byId = new Map(counts.map((r) => [r.categoryId, r._count._all]));
  return categories.map((c) => ({ ...c, jobCount: byId.get(c.id) ?? 0 }));
}

export const createCategory = (data: Parameters<typeof db.category.create>[0]["data"]) =>
  db.category.create({ data });
export const updateCategory = (id: string, data: Parameters<typeof db.category.update>[0]["data"]) =>
  db.category.update({ where: { id }, data });
export const countJobsInCategory = (id: string) => db.job.count({ where: { categoryId: id } });
export const deleteCategory = (id: string) => db.category.delete({ where: { id } });

/* ── Skills ── */

export async function upsertSkills(names: string[], c: Db = db): Promise<{ id: string; name: string; slug: string }[]> {
  const wanted = new Map<string, string>();
  for (const name of names) {
    const slug = slugify(name, 50) || normalizeKey(name);
    if (slug && !wanted.has(slug)) wanted.set(slug, name.trim());
  }
  if (wanted.size === 0) return [];
  await c.skill.createMany({
    data: [...wanted].map(([slug, name]) => ({ slug, name })),
    skipDuplicates: true,
  });
  return c.skill.findMany({ where: { slug: { in: [...wanted.keys()] } }, select: { id: true, name: true, slug: true } });
}

/* ── Sources ── */

export const listSources = (activeOnly = false) =>
  db.jobSource.findMany({
    where: activeOnly ? { isActive: true } : undefined,
    orderBy: { name: "asc" },
    include: { _count: { select: { jobs: true } } },
  });
export const getSourceBySlug = (slug: string, c: Db = db) => c.jobSource.findUnique({ where: { slug } });
export const getSource = (id: string) => db.jobSource.findUnique({ where: { id } });
export const createSource = (data: Parameters<typeof db.jobSource.create>[0]["data"]) =>
  db.jobSource.create({ data });
export const updateSource = (id: string, data: Parameters<typeof db.jobSource.update>[0]["data"]) =>
  db.jobSource.update({ where: { id }, data });
export const countJobsFromSource = (id: string) => db.job.count({ where: { sourceId: id } });
export const deleteSource = (id: string) => db.jobSource.delete({ where: { id } });

/** Every category (including hidden ones) with the number of jobs that use it, for the admin list. */
export const listCategoriesAdmin = () =>
  db.category.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }], include: { _count: { select: { jobs: true } } } });
