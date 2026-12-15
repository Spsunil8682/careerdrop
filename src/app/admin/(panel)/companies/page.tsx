import type { Metadata } from "next";
import { Suspense } from "react";
import { CompanyManager } from "@/features/admin/components/catalog-forms";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { requireAdmin } from "@/lib/admin-guard";
import { listCompanies } from "@/repositories/catalog.repository";

export const metadata: Metadata = { title: "Companies" };

async function List({ searchParams }: { searchParams: PageProps<"/admin/companies">["searchParams"] }) {
  await requireAdmin();
  const sp = await searchParams;
  const q = (Array.isArray(sp.q) ? sp.q[0] : sp.q)?.trim().slice(0, 80) || undefined;
  const rows = await listCompanies(q);
  return (
    <>
      <form role="search" className="flex max-w-md gap-2"><Input name="q" defaultValue={q} placeholder="Search companies" aria-label="Search companies" /><Button type="submit">Search</Button></form>
      <CompanyManager companies={rows.map((c) => ({ id: c.id, name: c.name, slug: c.slug, websiteUrl: c.websiteUrl, logoUrl: c.logoUrl, careersUrl: c.careersUrl, description: c.description, jobCount: c._count.jobs }))} />
    </>
  );
}

export default function Page({ searchParams }: PageProps<"/admin/companies">) {
  return <div className="space-y-5"><h1 className="text-2xl font-bold">Companies</h1><Suspense fallback={<div className="h-72 animate-pulse rounded-xl bg-muted/40" />}><List searchParams={searchParams} /></Suspense></div>;
}
