import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowLeftIcon } from "@/components/ui/icons";

export function FormPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mx-auto max-w-3xl">
      <Link href="/admin" className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-brand-700">
        <ArrowLeftIcon /> All jobs
      </Link>
      <h1 className="mt-3 mb-6 text-3xl font-semibold tracking-tight text-slate-900">{title}</h1>
      {children}
    </div>
  );
}

export function FormSkeleton() {
  return <div role="status" aria-label="Loading form" className="h-[40rem] animate-pulse rounded-2xl bg-slate-200" />;
}
