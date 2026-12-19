"use client";

import { BarChart3Icon, BriefcaseBusinessIcon, BuildingIcon, FlagIcon, HistoryIcon, KeyRoundIcon, LayoutListIcon, LinkIcon, TagsIcon, UploadIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const ITEMS = [
  { href: "/admin", label: "Overview", icon: BarChart3Icon, exact: true },
  { href: "/admin/analytics", label: "Analytics", icon: BarChart3Icon },
  { href: "/admin/jobs", label: "Jobs", icon: BriefcaseBusinessIcon },
  { href: "/admin/jobs/bulk", label: "Bulk import", icon: UploadIcon },
  { href: "/admin/companies", label: "Companies", icon: BuildingIcon },
  { href: "/admin/categories", label: "Categories", icon: TagsIcon },
  { href: "/admin/sources", label: "Sources", icon: LayoutListIcon },
  { href: "/admin/community", label: "Community links", icon: LinkIcon },
  { href: "/admin/interviews", label: "Interviews", icon: LayoutListIcon },
  { href: "/admin/reports", label: "Reports", icon: FlagIcon },
  { href: "/admin/api-keys", label: "API keys", icon: KeyRoundIcon },
  { href: "/admin/activity", label: "Activity", icon: HistoryIcon },
] as const;

export function AdminNav({ className }: { className?: string }) {
  const pathname = usePathname();
  // The most specific matching item wins, so "Jobs" isn't highlighted while on "Bulk import".
  const active = [...ITEMS].filter((i) => ("exact" in i ? pathname === i.href : pathname === i.href || pathname.startsWith(`${i.href}/`))).sort((a, b) => b.href.length - a.href.length)[0]?.href;
  return (
    <nav aria-label="Admin" className={cn("flex gap-1 lg:flex-col", className)}>
      {ITEMS.map(({ href, label, icon: Icon }) => (
        <Link key={href} href={href} aria-current={active === href ? "page" : undefined} className={cn("flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium whitespace-nowrap transition-colors hover:bg-muted", active === href ? "bg-brand-soft text-brand-ink dark:bg-muted dark:text-foreground" : "text-muted-foreground")}>
          <Icon className="size-4" aria-hidden="true" /> {label}
        </Link>
      ))}
    </nav>
  );
}
