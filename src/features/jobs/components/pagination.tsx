import Link from "next/link";
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

function pages(current: number, total: number): (number | "…")[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const set = new Set([1, total, current - 1, current, current + 1]);
  const sorted = [...set].filter((p) => p >= 1 && p <= total).sort((a, b) => a - b);
  const out: (number | "…")[] = [];
  sorted.forEach((p, i) => {
    if (i > 0 && p - sorted[i - 1]! > 1) out.push("…");
    out.push(p);
  });
  return out;
}

/** Plain links, so pagination works without JavaScript and every page is crawlable. */
export function Pagination({ page, totalPages, hrefFor }: { page: number; totalPages: number; hrefFor: (page: number) => string }) {
  if (totalPages <= 1) return null;
  const item = "min-w-8 px-2";
  return (
    <nav aria-label="Pagination" className="flex items-center justify-center gap-1">
      {page > 1 ? (
        <Link href={hrefFor(page - 1)} rel="prev" className={buttonVariants({ variant: "outline", size: "sm" })}><ChevronLeftIcon /> Prev</Link>
      ) : (
        <span aria-disabled="true" className={cn(buttonVariants({ variant: "outline", size: "sm" }), "pointer-events-none opacity-50")}><ChevronLeftIcon /> Prev</span>
      )}
      <ol className="flex items-center gap-1">
        {pages(page, totalPages).map((p, i) =>
          p === "…" ? (
            <li key={`gap-${i}`} aria-hidden="true" className="px-1 text-muted-foreground">…</li>
          ) : (
            <li key={p}>
              <Link href={hrefFor(p)} aria-current={p === page ? "page" : undefined} aria-label={`Page ${p}`} className={cn(buttonVariants({ variant: p === page ? "default" : "ghost", size: "sm" }), item)}>
                {p}
              </Link>
            </li>
          ),
        )}
      </ol>
      {page < totalPages ? (
        <Link href={hrefFor(page + 1)} rel="next" className={buttonVariants({ variant: "outline", size: "sm" })}>Next <ChevronRightIcon /></Link>
      ) : (
        <span aria-disabled="true" className={cn(buttonVariants({ variant: "outline", size: "sm" }), "pointer-events-none opacity-50")}>Next <ChevronRightIcon /></span>
      )}
    </nav>
  );
}
