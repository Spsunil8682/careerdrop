"use client";

import { ExternalLinkIcon, MailIcon, PhoneIcon } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { WhatsAppIcon } from "@/components/ui/brand-icons";
import type { PublicMethod } from "@/lib/job-dto";
import { trackEvent } from "@/lib/track-client";
import { platformFromUrl, whatsappLink } from "@/lib/url";
import { cn } from "@/lib/utils";
import { CopyButton } from "./copy-button";

export function emailSubject(job: { title: string; company: string }) {
  return `Application for ${job.title} at ${job.company} (via CareerDrop)`;
}

function MethodBlock({ method, job, closed }: { method: PublicMethod; job: { title: string; company: string }; closed: boolean }) {
  if (method.type === "EXTERNAL_LINK" && method.url) {
    const platform = method.label || platformFromUrl(method.url);
    return (
      <div className="space-y-1.5">
        {/* /go records the click, then redirects to the original posting. */}
        <a href={`/go/${method.id}`} target="_blank" rel="noopener noreferrer nofollow" className={cn(buttonVariants({ size: "lg" }), "w-full", closed && "opacity-70")}>
          Apply Now <ExternalLinkIcon />
        </a>
        <p className="text-center text-xs text-muted-foreground">Opens {platform} in a new tab</p>
      </div>
    );
  }
  if (method.type === "EMAIL" && method.email) {
    const href = `mailto:${method.email}?subject=${encodeURIComponent(emailSubject(job))}`;
    return (
      <div className="space-y-2 rounded-xl border bg-muted/40 p-3">
        <p className="flex items-center gap-2 text-sm font-medium"><MailIcon className="size-4" aria-hidden="true" /> Apply by email</p>
        <p className="font-mono text-sm break-all">{method.email}</p>
        <div className="flex flex-wrap gap-2">
          <a href={href} onClick={() => trackEvent({ kind: "hr_contact", action: "email", methodId: method.id })} className={buttonVariants({ size: "sm" })}>Apply via Email</a>
          <span onClickCapture={() => trackEvent({ kind: "hr_contact", action: "copy", methodId: method.id })}>
            <CopyButton value={method.email} label="Copy Email" successMessage="Email copied" />
          </span>
        </div>
      </div>
    );
  }
  if (method.type === "PHONE" && method.phone) {
    const wa = method.whatsappAuthorized ? whatsappLink(method.phone, `Hi, I'm interested in the ${job.title} role at ${job.company} that I found on CareerDrop.`) : null;
    return (
      <div className="space-y-2 rounded-xl border bg-muted/40 p-3">
        <p className="flex items-center gap-2 text-sm font-medium"><PhoneIcon className="size-4" aria-hidden="true" /> Contact recruiter</p>
        <p className="font-mono text-sm">{method.phone}</p>
        <div className="flex flex-wrap gap-2">
          <span onClickCapture={() => trackEvent({ kind: "hr_contact", action: "copy", methodId: method.id })}>
            <CopyButton value={method.phone} label="Copy Number" successMessage="Number copied" />
          </span>
          {wa && (
            <a href={wa} target="_blank" rel="noopener noreferrer" onClick={() => trackEvent({ kind: "hr_contact", action: "whatsapp", methodId: method.id })} className={cn(buttonVariants({ size: "sm" }), "bg-[#25D366] text-[#06210f] hover:bg-[#25D366]/85")}>
              <WhatsAppIcon /> WhatsApp
            </a>
          )}
        </div>
      </div>
    );
  }
  return null;
}

/** All public ways to apply, in order: official links first, then email, then phone. */
export function ApplyPanel({ methods, job, closed, instructions }: { methods: PublicMethod[]; job: { title: string; company: string }; closed: boolean; instructions: string | null }) {
  const order = { EXTERNAL_LINK: 0, EMAIL: 1, PHONE: 2 } as const;
  const sorted = [...methods].sort((a, b) => order[a.type] - order[b.type]);
  return (
    <section id="apply" aria-labelledby="apply-heading" className="scroll-mt-24 space-y-4 rounded-2xl border bg-card p-5">
      <h2 id="apply-heading" className="text-base font-semibold">How to apply</h2>
      {closed && <p className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">This job may no longer be accepting applications.</p>}
      {sorted.length === 0 ? (
        <p className="text-sm text-muted-foreground">No public application details are available for this job. Please check the original posting.</p>
      ) : (
        sorted.map((m) => <MethodBlock key={m.id} method={m} job={job} closed={closed} />)
      )}
      {instructions && (
        <div className="border-t pt-3">
          <h3 className="text-sm font-medium">Application instructions</h3>
          <p className="mt-1 text-sm whitespace-pre-line text-muted-foreground">{instructions}</p>
        </div>
      )}
      <p className="text-xs text-muted-foreground">CareerDrop doesn&apos;t hire. You apply directly with the employer or recruiter.</p>
    </section>
  );
}

/** Fixed bottom bar on small screens: one tap to the primary way of applying. */
export function MobileApplyBar({ methods }: { methods: PublicMethod[] }) {
  const link = methods.find((m) => m.type === "EXTERNAL_LINK" && m.url);
  return (
    <div className="fixed inset-x-0 bottom-0 z-40 border-t bg-background/95 p-3 backdrop-blur supports-[backdrop-filter]:bg-background/80 lg:hidden" style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))" }}>
      {link ? (
        <a href={`/go/${link.id}`} target="_blank" rel="noopener noreferrer nofollow" className={cn(buttonVariants({ size: "lg" }), "w-full")}>Apply Now <ExternalLinkIcon /></a>
      ) : (
        <a href="#apply" className={cn(buttonVariants({ size: "lg" }), "w-full")}>How to apply</a>
      )}
    </div>
  );
}
