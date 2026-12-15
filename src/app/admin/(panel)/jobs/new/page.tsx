import type { Metadata } from "next";
import { Suspense } from "react";
import { JobForm } from "@/features/admin/components/job-form";
import { requireAdmin } from "@/lib/admin-guard";
import * as catalog from "@/repositories/catalog.repository";

export const metadata: Metadata = { title: "New job" };

async function Content() {
  await requireAdmin();
  const [categories, sources] = await Promise.all([catalog.listCategories(true), catalog.listSources(true)]);
  return <JobForm categories={categories.map((c) => ({ slug: c.slug, name: c.name }))} sources={sources.map((s) => ({ slug: s.slug, name: s.name }))} />;
}

export default function NewJobPage() {
  return (
    <div className="space-y-5">
      <div><h1 className="text-2xl font-bold">New job</h1><p className="text-sm text-muted-foreground">Save a draft first, or publish straight away once it passes the checks.</p></div>
      <Suspense fallback={<div className="h-96 animate-pulse rounded-xl bg-muted/40" />}><Content /></Suspense>
    </div>
  );
}
