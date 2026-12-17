import Link from "next/link";
import { ChevronRightIcon } from "lucide-react";
import { absoluteUrl } from "@/config/site";
import { JsonLd } from "@/components/seo/json-ld";
import { breadcrumbJsonLd } from "@/lib/seo";

export interface Crumb {
  name: string;
  href: string;
}

/** Visible breadcrumb trail plus matching BreadcrumbList structured data. */
export function Breadcrumbs({ items }: { items: Crumb[] }) {
  const all = [{ name: "Home", href: "/" }, ...items];
  return (
    <>
      <JsonLd data={breadcrumbJsonLd(all.map((c) => ({ name: c.name, url: absoluteUrl(c.href) })))} />
      <nav aria-label="Breadcrumb" className="text-sm text-muted-foreground">
        <ol className="flex items-center gap-1 overflow-hidden">
          {all.map((c, i) => (
            <li key={c.href} className={i === all.length - 1 ? "flex min-w-0 items-center gap-1" : "flex shrink-0 items-center gap-1"}>
              {i > 0 && <ChevronRightIcon className="size-3.5 shrink-0" aria-hidden="true" />}
              {i === all.length - 1 ? (
                <span aria-current="page" className="truncate font-medium text-foreground">{c.name}</span>
              ) : (
                <Link href={c.href} className="hover:text-foreground hover:underline">{c.name}</Link>
              )}
            </li>
          ))}
        </ol>
      </nav>
    </>
  );
}

export function PageHeader({ title, description, children }: { title: string; description?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <header className="space-y-3">
      {children}
      <h1 className="text-3xl font-bold tracking-tight text-balance sm:text-4xl">{title}</h1>
      {description && <div className="max-w-3xl text-base text-muted-foreground sm:text-lg">{description}</div>}
    </header>
  );
}
