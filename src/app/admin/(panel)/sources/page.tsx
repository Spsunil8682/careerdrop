import type { Metadata } from "next";
import { Suspense } from "react";
import { SourceManager } from "@/features/admin/components/catalog-forms";
import { requireAdmin } from "@/lib/admin-guard";
import { listSources } from "@/repositories/catalog.repository";

export const metadata: Metadata = { title: "Job sources" };

async function Content() {
  await requireAdmin();
  const rows = await listSources();
  return <SourceManager sources={rows.map((s) => ({ id: s.id, name: s.name, slug: s.slug, type: s.type, baseUrl: s.baseUrl, isActive: s.isActive, jobCount: s._count.jobs }))} />;
}

export default function Page() {
  return <div className="space-y-5"><div><h1 className="text-2xl font-bold">Job sources</h1><p className="text-sm text-muted-foreground">Where jobs come from. Shown on each job for attribution.</p></div><Suspense fallback={<div className="h-72 animate-pulse rounded-xl bg-muted/40" />}><Content /></Suspense></div>;
}
