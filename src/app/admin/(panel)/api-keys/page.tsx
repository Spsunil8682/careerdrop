import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ApiKeyManager } from "@/features/admin/components/api-keys";
import { requireAdmin } from "@/lib/admin-guard";
import { listApiKeys } from "@/repositories/apikey.repository";

export const metadata: Metadata = { title: "API keys" };

async function Content() {
  await requireAdmin();
  const rows = await listApiKeys();
  return <ApiKeyManager keys={rows.map((k) => ({ id: k.id, name: k.name, prefix: k.prefix, scopes: k.scopes, rateLimitPerMinute: k.rateLimitPerMinute, lastUsedAt: k.lastUsedAt?.toISOString() ?? null, expiresAt: k.expiresAt?.toISOString() ?? null, revokedAt: k.revokedAt?.toISOString() ?? null, createdAt: k.createdAt.toISOString(), createdBy: k.createdBy?.email ?? null }))} />;
}

export default function Page() {
  return (
    <div className="space-y-5">
      <div><h1 className="text-2xl font-bold">API keys</h1><p className="text-sm text-muted-foreground">For publishing jobs from outside the dashboard. The OpenAPI spec is at <Link href="/api/v1/openapi.json" className="underline" target="_blank">/api/v1/openapi.json</Link>.</p></div>
      <Suspense fallback={<div className="h-64 animate-pulse rounded-xl bg-muted/40" />}><Content /></Suspense>
    </div>
  );
}
