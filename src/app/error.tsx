"use client";

import { buttonClass } from "@/components/ui/button";
import { Container } from "@/components/ui/container";

export default function ErrorPage({ retry }: { error: unknown; retry: () => void }) {
  return (
    <Container className="py-24 text-center">
      <h1 className="text-2xl font-semibold text-slate-900">Something went wrong</h1>
      <p className="mt-3 text-slate-600">We couldn&apos;t load this page. Please try again.</p>
      <button type="button" onClick={() => retry()} className={buttonClass("primary", "md", "mt-6")}>
        Try again
      </button>
    </Container>
  );
}
