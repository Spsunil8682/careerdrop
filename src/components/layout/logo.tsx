import Link from "next/link";
import { SITE } from "@/config/site";
import { cn } from "@/lib/utils";

/** A drop (the "drop" in CareerDrop) holding an upward arrow. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={cn("size-8", className)} aria-hidden="true">
      <path d="M16 2c5.2 6.2 9 10.3 9 15.2A9 9 0 0 1 7 17.2C7 12.3 10.800 8.200 16 2Z" fill="#50E2AD" />
      <path d="M16 22.5v-9M12 16.5l4-4 4 4" fill="none" stroke="#0B192D" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <Link href="/" className={cn("flex items-center gap-2 rounded-md font-semibold tracking-tight", className)} aria-label={`${SITE.name} home`}>
      <LogoMark />
      <span className="text-lg">
        Career<span className="text-brand-ink">Drop</span>
      </span>
    </Link>
  );
}
