import { invalidate, TAGS } from "@/lib/cache";
import { AppError } from "@/lib/errors";
import { slugify } from "@/lib/text";
import * as audit from "@/repositories/audit.repository";
import * as catalog from "@/repositories/catalog.repository";
import * as settings from "@/repositories/settings.repository";
import type { Actor } from "@/types/actor";
import type { CategoryForm, CommunitySettingsForm, CompanyForm, SourceForm } from "@/validators/admin";

const isUnique = (e: unknown) => (e as { code?: string })?.code === "P2002";

/* ── Categories ── */

export async function createCategory(input: CategoryForm, actor: Actor) {
  const slug = slugify(input.name, 60);
  if (!slug) throw new AppError("VALIDATION_ERROR", "Enter a name with letters or numbers.");
  try {
    const row = await catalog.createCategory({ ...input, slug });
    await audit.writeAudit({ actor, action: "category.created", entityType: "Category", entityId: row.id, summary: `Created category "${row.name}"` });
    invalidate(TAGS.catalog);
    return row;
  } catch (e) {
    if (isUnique(e)) throw new AppError("VALIDATION_ERROR", `A category with the slug "${slug}" already exists.`);
    throw e;
  }
}

/** The slug is never changed, so existing URLs keep working. */
export async function updateCategory(id: string, input: CategoryForm, actor: Actor) {
  const row = await catalog.updateCategory(id, input);
  await audit.writeAudit({ actor, action: "category.updated", entityType: "Category", entityId: id, summary: `Updated category "${row.name}"` });
  invalidate(TAGS.catalog, TAGS.jobs);
  return row;
}

export async function deleteCategory(id: string, actor: Actor) {
  const count = await catalog.countJobsInCategory(id);
  if (count > 0) throw new AppError("INVALID_STATE", `${count} job${count === 1 ? " uses" : "s use"} this category. Deactivate it instead, or move the jobs first.`);
  const row = await catalog.deleteCategory(id);
  await audit.writeAudit({ actor, action: "category.deleted", entityType: "Category", entityId: id, summary: `Deleted category "${row.name}"` });
  invalidate(TAGS.catalog);
}

/* ── Sources ── */

export async function createSource(input: SourceForm, actor: Actor) {
  const slug = slugify(input.name, 40);
  try {
    const row = await catalog.createSource({ ...input, slug });
    await audit.writeAudit({ actor, action: "source.created", entityType: "JobSource", entityId: row.id, summary: `Created source "${row.name}"` });
    invalidate(TAGS.catalog);
    return row;
  } catch (e) {
    if (isUnique(e)) throw new AppError("VALIDATION_ERROR", `A source with the slug "${slug}" already exists.`);
    throw e;
  }
}

export async function updateSource(id: string, input: SourceForm, actor: Actor) {
  const row = await catalog.updateSource(id, input);
  await audit.writeAudit({ actor, action: "source.updated", entityType: "JobSource", entityId: id, summary: `Updated source "${row.name}"` });
  invalidate(TAGS.catalog, TAGS.jobs);
  return row;
}

export async function deleteSource(id: string, actor: Actor) {
  const count = await catalog.countJobsFromSource(id);
  if (count > 0) throw new AppError("INVALID_STATE", `${count} job${count === 1 ? " comes" : "s come"} from this source. Deactivate it instead.`);
  const row = await catalog.deleteSource(id);
  await audit.writeAudit({ actor, action: "source.deleted", entityType: "JobSource", entityId: id, summary: `Deleted source "${row.name}"` });
  invalidate(TAGS.catalog);
}

/* ── Companies ── */

export async function updateCompany(id: string, input: CompanyForm, actor: Actor) {
  const row = await catalog.updateCompany(id, {
    name: input.name,
    websiteUrl: input.websiteUrl ?? null,
    logoUrl: input.logoUrl ?? null,
    careersUrl: input.careersUrl ?? null,
    description: input.description ?? null,
  });
  await audit.writeAudit({ actor, action: "company.updated", entityType: "Company", entityId: id, summary: `Updated company "${input.name}"` });
  invalidate(TAGS.jobs, TAGS.catalog);
  return row;
}

/* ── Community links ── */

export async function saveCommunitySettings(input: CommunitySettingsForm, actor: Actor) {
  const row = await settings.saveSettings({
    whatsappChannelUrl: input.whatsappChannelUrl ?? null,
    telegramChannelUrl: input.telegramChannelUrl ?? null,
    contactEmail: input.contactEmail ?? null,
  });
  await audit.writeAudit({
    actor, action: "settings.updated", entityType: "PlatformSettings", entityId: "default", summary: "Updated community links and contact email",
    metadata: { whatsappConfigured: Boolean(row.whatsappChannelUrl), telegramConfigured: Boolean(row.telegramChannelUrl) },
  });
  invalidate(TAGS.settings);
  return row;
}
