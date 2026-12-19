"use client";
import { CheckIcon, Share2Icon } from "lucide-react";
import { useState } from "react";
import { trackEvent } from "@/lib/track-client";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

/** Uses the native share sheet where available, otherwise copies the link. */
export function ShareButton({ jobId, path, title, variant = "outline", size = "sm", label = "Share" }: { jobId: string; path: string; title: string; variant?: "outline" | "ghost"; size?: "sm" | "default" | "icon"; label?: string }) {
  const [done, setDone] = useState(false);
  async function share() {
    const url = new URL(path, window.location.origin).toString();
    try {
      if (typeof navigator.share === "function") {
        await navigator.share({ title, url });
        trackEvent({kind:"job_share",jobId});
        return;
      }
      await navigator.clipboard.writeText(url);
      trackEvent({kind:"job_share",jobId});
      setDone(true);
      toast.success("Link copied");
      setTimeout(() => setDone(false), 2000);
    } catch (e) {
      if ((e as Error).name !== "AbortError") toast.error("Couldn't share. Copy the link from the address bar instead.");
    }
  }
  return (
    <Button type="button" variant={variant} size={size} onClick={share} aria-label={size === "icon" ? `Share ${title}` : undefined}>
      {done ? <CheckIcon /> : <Share2Icon />}
      {size !== "icon" && label}
    </Button>
  );
}
