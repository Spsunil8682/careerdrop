import Link from "next/link";
import { buttonClass } from "@/components/ui/button";
import { Container } from "@/components/ui/container";

export default function NotFound() {
  return (
    <Container className="py-24 text-center">
      <p className="text-sm font-semibold text-brand-700">404</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900">
        This page isn&apos;t available
      </h1>
      <p className="mx-auto mt-3 max-w-md text-slate-600">
        The job may have been filled or removed. Browse the current openings
        instead.
      </p>
      <Link href="/jobs" className={buttonClass("primary", "lg", "mt-8")}>
        Browse all jobs
      </Link>
    </Container>
  );
}
