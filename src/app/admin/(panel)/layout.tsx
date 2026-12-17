import Link from "next/link";
import { Suspense } from "react";
import { LogOutIcon } from "lucide-react";
import { AdminNav } from "@/features/admin/components/admin-nav";
import { Logo } from "@/components/layout/logo";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { Button } from "@/components/ui/button";
import { requireAdmin } from "@/lib/admin-guard";
import { signOutAction } from "../actions-shared";


async function Who() {
  const admin = await requireAdmin();
  return (
    <div className="flex items-center gap-2">
      <span className="hidden text-sm text-muted-foreground sm:inline">{admin.email}</span>
      <form action={signOutAction}><Button type="submit" variant="outline" size="sm" aria-label="Sign out"><LogOutIcon /><span className="hidden sm:inline">Sign out</span></Button></form>
    </div>
  );
}

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b bg-background px-4">
        <div className="flex min-w-0 items-center gap-2 sm:gap-3"><Link href="/admin"><Logo /></Link><span className="rounded-md bg-muted px-2 py-0.5 text-xs font-medium">Admin</span></div>
        <div className="flex items-center gap-2">
          <Link href="/" target="_blank" className="hidden text-sm text-muted-foreground hover:text-foreground sm:inline">View site</Link>
          <ThemeToggle />
          <Suspense fallback={null}><Who /></Suspense>
        </div>
      </header>
      <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-4 p-4 lg:flex-row lg:gap-8 lg:p-6">
        <aside className="lg:w-52 lg:shrink-0"><Suspense fallback={<div className="h-10" />}><AdminNav className="overflow-x-auto pb-1 lg:sticky lg:top-20 lg:overflow-visible" /></Suspense></aside>
        <main id="main" className="min-w-0 flex-1">{children}</main>
      </div>
    </div>
  );
}
