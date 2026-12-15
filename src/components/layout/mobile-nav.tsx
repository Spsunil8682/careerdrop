"use client";

import { MenuIcon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Logo } from "./logo";

export function MobileNav({
  links,
  communityHref,
  footer,
}: {
  links: readonly { href: string; label: string }[];
  /** Present only when at least one community channel is configured. */
  communityHref: string | null;
  footer?: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const all = communityHref ? [...links, { href: communityHref, label: "Join Community" }] : links;
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger render={<Button type="button" variant="ghost" size="icon" className="lg:hidden" aria-label="Open menu" />}>
        <MenuIcon />
      </SheetTrigger>
      <SheetContent side="right" className="w-[min(20rem,90vw)]">
        <SheetHeader>
          <SheetTitle className="sr-only">Menu</SheetTitle>
          <Logo />
        </SheetHeader>
        <nav aria-label="Mobile" className="flex flex-col gap-1 px-4">
          {all.map((l) => (
            <Link key={l.href} href={l.href} onClick={() => setOpen(false)} className="rounded-lg px-3 py-3 text-base font-medium hover:bg-muted">
              {l.label}
            </Link>
          ))}
        </nav>
        {footer && <div className="mt-auto border-t p-4">{footer}</div>}
      </SheetContent>
    </Sheet>
  );
}
