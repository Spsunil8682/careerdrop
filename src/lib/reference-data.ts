import { DEFAULT_CATEGORIES, DEFAULT_SOURCES } from "@/config/options";
import type { PrismaClient } from "@/generated/prisma/client";
import { slugify } from "./text";

/** Creates the categories, job sources and settings row every installation needs. Safe to run repeatedly. */
export async function ensureReferenceData(client: PrismaClient) {
  for (const [index, name] of DEFAULT_CATEGORIES.entries()) {
    const slug = slugify(name, 60);
    await client.category.upsert({
      where: { slug },
      create: { name, slug, sortOrder: index * 10 },
      update: {}, // never overwrite edits made in the admin dashboard
    });
  }
  for (const s of DEFAULT_SOURCES) {
    await client.jobSource.upsert({
      where: { slug: s.slug },
      create: { name: s.name, slug: s.slug, type: s.type, baseUrl: s.baseUrl },
      update: {},
    });
  }
  await client.platformSettings.upsert({ where: { id: "default" }, create: { id: "default" }, update: {} });
}
