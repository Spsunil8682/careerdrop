import Link from "next/link";
import { Container } from "@/components/ui/container";
import { CATEGORIES, SITE_NAME } from "@/lib/constants";
import { jobsHref } from "@/lib/job-query";

export function Footer() {
  return (
    <footer className="mt-16 border-t border-slate-200 bg-white">
      <Container className="grid gap-8 py-10 sm:grid-cols-[1.4fr_2fr]">
        <div>
          <p className="text-base font-semibold text-slate-900">{SITE_NAME}</p>
          <p className="mt-2 max-w-sm text-sm text-slate-600">
            Hand-picked developer jobs, updated daily. We link you straight to
            the original posting or the recruiter. No account, no resume upload.
          </p>
        </div>
        <div>
          <p className="text-sm font-semibold text-slate-900">Browse by category</p>
          <ul className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:grid-cols-3">
            {CATEGORIES.map((c) => (
              <li key={c.value}>
                <Link
                  href={jobsHref({ categories: [c.value] })}
                  className="text-slate-600 hover:text-brand-700"
                >
                  {c.label} jobs
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </Container>
      <div className="border-t border-slate-100 py-4 text-center text-xs text-slate-500">
        {SITE_NAME} lists jobs from other sites. Applications are handled by the
        employer, not by us.
      </div>
    </footer>
  );
}
