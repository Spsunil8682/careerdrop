import Link from "next/link";
import { buttonClass } from "@/components/ui/button";
import { ArrowLeftIcon, ArrowRightIcon } from "@/components/ui/icons";
import { jobsHref } from "@/lib/job-query";
import { cn } from "@/lib/utils";
import type { JobFilters } from "@/types/job";

/** Page numbers to show: first, last, and a window around the current page. */
function pageList(current: number, total: number): (number | "gap")[] {
  const pages: (number | "gap")[] = [];
  for (let p = 1; p <= total; p++) {
    if (p === 1 || p === total || Math.abs(p - current) <= 1) pages.push(p);
    else if (pages[pages.length - 1] !== "gap") pages.push("gap");
  }
  return pages;
}

export function Pagination({
  filters,
  page,
  totalPages,
}: {
  filters: JobFilters;
  page: number;
  totalPages: number;
}) {
  if (totalPages <= 1) return null;
  const href = (p: number) => jobsHref({ ...filters, page: p });

  return (
    <nav aria-label="Pagination" className="mt-8 flex items-center justify-between gap-2">
      {page > 1 ? (
        <Link href={href(page - 1)} className={buttonClass("secondary", "md")}>
          <ArrowLeftIcon /> <span className="hidden sm:inline">Previous</span>
        </Link>
      ) : (
        <span />
      )}

      <ul className="flex items-center gap-1">
        {pageList(page, totalPages).map((p, i) =>
          p === "gap" ? (
            <li key={`gap-${i}`} className="px-1 text-slate-400">…</li>
          ) : (
            <li key={p}>
              <Link
                href={href(p)}
                aria-current={p === page ? "page" : undefined}
                aria-label={`Page ${p}`}
                className={cn(
                  "flex size-10 items-center justify-center rounded-lg text-sm font-medium",
                  p === page
                    ? "bg-brand-600 text-white"
                    : "text-slate-700 hover:bg-slate-100",
                )}
              >
                {p}
              </Link>
            </li>
          ),
        )}
      </ul>

      {page < totalPages ? (
        <Link href={href(page + 1)} className={buttonClass("secondary", "md")}>
          <span className="hidden sm:inline">Next</span> <ArrowRightIcon />
        </Link>
      ) : (
        <span />
      )}
    </nav>
  );
}
