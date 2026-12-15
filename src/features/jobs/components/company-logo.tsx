"use client";
import { useState } from "react";
import { cn } from "@/lib/utils";

/**
 * Plain <img> on purpose: logos come from arbitrary company hosts, and next/image would need an
 * open remotePatterns allow-list. Falls back to initials when there's no logo or it fails to load.
 */
export function CompanyLogo({ name, logoUrl, className }: { name: string; logoUrl: string | null; className?: string }) {
  const [failed, setFailed] = useState(false);
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("");
  return (
    <span className={cn("flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border bg-muted text-sm font-semibold text-muted-foreground", className)}>
      {logoUrl && !failed ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={logoUrl} alt={`${name} logo`} loading="lazy" decoding="async" referrerPolicy="no-referrer" className="size-full bg-white object-contain p-1" onError={() => setFailed(true)} />
      ) : (
        <span aria-hidden="true">{initials || "?"}</span>
      )}
    </span>
  );
}
