"use client";
import { BookmarkIcon } from "lucide-react";
import { useSyncExternalStore } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { trackEvent } from "@/lib/track-client";

function subscribe(refresh: () => void) {
  window.addEventListener("storage", refresh);
  return () => window.removeEventListener("storage", refresh);
}
export function Bookmark({ jobId }: { jobId: string }) {
  const key = "cd-saved-" + jobId;
  const saved = useSyncExternalStore(
    subscribe,
    () => {
      try {
        return !!localStorage.getItem(key);
      } catch {
        return false;
      }
    },
    () => false,
  );
  return (
    <Button
      size="sm"
      variant="outline"
      aria-pressed={saved}
      onClick={() => {
        try {
          if (saved) localStorage.removeItem(key);
          else localStorage.setItem(key, "1");
          window.dispatchEvent(new Event("storage"));
          trackEvent({ kind: saved ? "unbookmark" : "bookmark", jobId });
        } catch {
          toast.error("Browser storage is unavailable.");
        }
      }}
    >
      <BookmarkIcon className={saved ? "fill-current" : ""} />
      {saved ? "Saved" : "Save job"}
    </Button>
  );
}
