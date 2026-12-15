import type { Metadata } from "next";
import { Suspense } from "react";
import { BulkImport } from "@/features/admin/components/bulk-import";
import { requireAdmin } from "@/lib/admin-guard";

export const metadata: Metadata = { title: "Bulk import" };

async function Guard() { await requireAdmin(); return <BulkImport />; }

export default function BulkPage() {
  return (
    <div className="space-y-5">
      <div><h1 className="text-2xl font-bold">Bulk import</h1><p className="text-sm text-muted-foreground">Paste several jobs at once, for example from a spreadsheet export or a ChatGPT answer.</p></div>
      <Suspense fallback={<div className="h-72 animate-pulse rounded-xl bg-muted/40" />}><Guard /></Suspense>
    </div>
  );
}
