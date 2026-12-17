import Link from "next/link";
import { CommunityButtons, hasCommunity } from "@/features/community/components/community-buttons";
import { buttonVariants } from "@/components/ui/button";
import { MAIN_NAV } from "@/config/site";
import { cn } from "@/lib/utils";
import { Logo } from "./logo";
import { MobileNav } from "./mobile-nav";
import { ThemeToggle } from "./theme-toggle";

export async function SiteHeader() {
  const community = await hasCommunity();
  return (
    <header className="sticky top-0 z-40 border-b bg-background/85 backdrop-blur supports-[backdrop-filter]:bg-background/70">
      <div className="mx-auto flex h-16 w-full max-w-7xl items-center gap-4 px-4 sm:px-6">
        <Logo />
        <nav aria-label="Main" className="ml-6 hidden items-center gap-1 lg:flex">
          {MAIN_NAV.map((l) => (
            <Link key={l.href} href={l.href} className="rounded-md px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground">
              {l.label}
            </Link>
          ))}
          {community && (
            <Link href="/community" className="rounded-md px-3 py-2 text-sm font-medium text-brand-ink transition-colors hover:bg-brand-soft">
              Join Community
            </Link>
          )}
        </nav>
        <div className="ml-auto flex items-center gap-1">
          <ThemeToggle />
          <Link href="/jobs" className={cn(buttonVariants(), "hidden sm:inline-flex")}>
            Find jobs
          </Link>
          <MobileNav links={MAIN_NAV} communityHref={community ? "/community" : null} footer={<CommunityButtons placement="nav" stacked />} />
        </div>
      </div>
    </header>
  );
}
