import type { Metadata } from "next";
import { Suspense } from "react";
import { CategoryManager } from "@/features/admin/components/catalog-forms";
import { requireAdmin } from "@/lib/admin-guard";
import { listCategoriesAdmin } from "@/repositories/catalog.repository";

export const metadata: Metadata = { title: "Categories" };

async function Content() {
  await requireAdmin();
  const rows = await listCategoriesAdmin();
  return <CategoryManager categories={rows.map((c) => ({ id: c.id, name: c.name, slug: c.slug, description: c.description, intro: c.intro, seoTitle: c.seoTitle, seoDescription: c.seoDescription, sortOrder: c.sortOrder, isActive: c.isActive, jobCount: c._count.jobs }))} />;
}

export default function Page() {
  return <div className="space-y-5"><div><h1 className="text-2xl font-bold">Categories</h1><p className="text-sm text-muted-foreground">Control what appears in filters, on the home page and as landing pages.</p></div><Suspense fallback={<div className="h-72 animate-pulse rounded-xl bg-muted/40" />}><Content /></Suspense></div>;
}
