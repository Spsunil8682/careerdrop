import Link from "next/link";
import { CommunityButtons } from "@/features/community/components/community-buttons";
import { LEGAL_NAV, MAIN_NAV, SITE } from "@/config/site";
import { getCategoriesWithCounts } from "@/services/public-jobs";
import { Logo } from "./logo";

const linkClass = "text-sm text-muted-foreground transition-colors hover:text-foreground";

export async function SiteFooter() {
  const categories = (await getCategoriesWithCounts()).filter((c) => c.slug !== "internships" && c.slug !== "fresher-jobs").slice(0, 8);
  return (
    <footer className="mt-20 border-t bg-muted/40">
      <div className="mx-auto grid grid-cols-1 w-full max-w-7xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div className="space-y-4">
          <Logo />
          <p className="text-sm font-medium">{SITE.tagline}</p>
          <p className="max-w-sm text-sm text-muted-foreground">
            CareerDrop collects tech job openings from many platforms in one place. We aggregate listings and link to the original source; we are not the hiring company.
          </p>
          <CommunityButtons placement="footer" size="sm" className="max-w-xs" stacked />
        </div>
        <nav aria-label="Explore" className="space-y-3">
          <h2 className="text-sm font-semibold">Explore</h2>
          <ul className="space-y-2">
            {MAIN_NAV.filter((l) => l.href !== "/").map((l) => (
              <li key={l.href}><Link href={l.href} className={linkClass}>{l.label}</Link></li>
            ))}
          </ul>
        </nav>
        <nav aria-label="Categories" className="space-y-3">
          <h2 className="text-sm font-semibold">Popular categories</h2>
          <ul className="space-y-2">
            {categories.map((c) => (
              <li key={c.slug}><Link href={`/jobs/category/${c.slug}`} className={linkClass}>{c.name}</Link></li>
            ))}
          </ul>
        </nav>
        <nav aria-label="Company" className="space-y-3">
          <h2 className="text-sm font-semibold">CareerDrop</h2>
          <ul className="space-y-2">
            {LEGAL_NAV.map((l) => (
              <li key={l.href}><Link href={l.href} className={linkClass}>{l.label}</Link></li>
            ))}
          </ul>
        </nav>
      </div>
      <div className="border-t">
        <p className="mx-auto max-w-7xl px-4 py-5 text-xs text-muted-foreground sm:px-6">
          © {SITE.name}. Job listings belong to their respective employers and sources. Always verify a job before sharing personal details, and never pay for an application.
        </p>
      </div>
    </footer>
  );
}
