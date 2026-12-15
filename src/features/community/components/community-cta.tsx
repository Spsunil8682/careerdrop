import { BellRingIcon } from "lucide-react";
import { COMMUNITY_CTA } from "@/config/site";
import { cn } from "@/lib/utils";
import { CommunityButtons, hasCommunity } from "./community-buttons";

/** Join-the-community banner. Renders nothing until a channel link is configured. */
export async function CommunityCta({ placement, className, compact = false }: { placement: "home" | "jobs" | "job_detail" | "category" | "footer"; className?: string; compact?: boolean }) {
  if (!(await hasCommunity())) return null;
  return (
    <section aria-label="Join our community" className={cn("rounded-2xl border bg-navy p-6 text-white sm:p-8 dark:bg-card", className)}>
      <div className={cn("flex flex-col gap-5", !compact && "lg:flex-row lg:items-center lg:justify-between")}>
        <div className="flex gap-4">
          <span className="hidden size-11 shrink-0 items-center justify-center rounded-xl bg-brand text-brand-foreground sm:flex">
            <BellRingIcon className="size-5" />
          </span>
          <div>
            <h2 className="text-lg font-semibold sm:text-xl">Never miss a fresh job</h2>
            <p className="mt-1 max-w-xl text-sm text-white/80">{COMMUNITY_CTA}</p>
          </div>
        </div>
        <CommunityButtons placement={placement} size="lg" className="shrink-0" />
      </div>
    </section>
  );
}
