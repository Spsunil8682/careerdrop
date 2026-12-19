"use client";
import { useEffect, useState, useRef } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { consent, preference, trackEvent } from "@/lib/track-client";
import { filters, pages } from "@/config/analytics";

function pageName(path: string) {
  if (path === "/") return "home";
  if (path.startsWith("/jobs/category/")) return "category";
  if (path.startsWith("/jobs/location/")) return "location";
  if (path.startsWith("/jobs/")) return "job";
  if (path === "/interviews/submit") return "submit";
  if (path.startsWith("/interviews/")) return "interview";
  return pages.find((p) => "/" + p === path) ?? "other";
}
function tag(value: string | null) {
  return value && /^[a-zA-Z][a-zA-Z0-9_-]{0,59}$/.test(value) && !/[0-9]{7}/.test(value)
    ? value.toLowerCase()
    : undefined;
}
export function AnalyticsControls({ google }: { google: boolean }) {
  const path = usePathname(),
    params = useSearchParams();
  const [open, setOpen] = useState(false);
  const [choice, setChoice] = useState<string>();
  const previous = useRef<string | null>(null);
  useEffect(() => {
    const update = () => {
      const value = preference();
      setChoice(value);
      setOpen(!value);
    };
    update();
    window.addEventListener("cd-consent", update);
    return () => window.removeEventListener("cd-consent", update);
  }, []);
  useEffect(() => {
    if (choice !== "site" && choice !== "all") {
      previous.current = null;
      return;
    }
    const current = location.origin + path + "?" + params.toString();
    if (previous.current === current) return;
    const before = previous.current ? new URL(previous.current) : null;
    previous.current = current;
    const page = pageName(path);
    let referrer: string | undefined;
    if (!before && document.referrer) {
      try {
        const host = new URL(document.referrer).hostname.toLowerCase();
        if (host !== location.hostname && /^[a-z0-9.-]{1,100}$/.test(host) && !/[0-9]{7}|^[\d.]+$/.test(host))
          referrer = host.replace(/^www\./, "");
      } catch {}
    }
    trackEvent({
      kind: "page_view",
      page,
      referrer,
      source: tag(params.get("utm_source")),
      medium: tag(params.get("utm_medium")),
      campaign: tag(params.get("utm_campaign")),
    });
    if (["jobs", "category", "location", "remote-jobs", "internships", "fresher-jobs"].includes(page)) {
      const old = before?.searchParams;
      if (params.get("q")?.trim() && params.get("q") !== old?.get("q")) trackEvent({ kind: "job_search" });
      for (const filter of filters)
        if (params.has(filter) && params.get(filter) !== old?.get(filter))
          trackEvent({ kind: "filter", filter });
    }
  }, [path, params, choice]);
  return (
    <div className="mx-auto w-full max-w-7xl px-5 py-3 text-sm text-muted-foreground">
      <button type="button" className="underline" onClick={() => setOpen(true)}>
        Analytics preferences
      </button>
      {open && (
        <aside
          aria-label="Analytics preferences"
          className="fixed bottom-24 lg:bottom-4 left-4 z-50 max-h-[70vh] w-[min(25rem,calc(100vw-2rem))] space-y-3 overflow-auto rounded-xl border bg-card p-4 text-card-foreground shadow-lg"
        >
          <h2 className="font-semibold">Analytics preferences</h2>
          {choice === "blocked" ? (
            <p>Your browser privacy signal has disabled analytics.</p>
          ) : (
            <>
              <p>
                Help improve CareerDrop with optional cookies for visits and interactions.{" "}
                {google && "You can also share limited events with Google Analytics."}{" "}
                <Link className="underline" href="/privacy-policy">
                  Privacy policy
                </Link>
              </p>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="outline" onClick={() => consent("off")}>
                  Decline
                </Button>
                <Button size="sm" variant="outline" onClick={() => consent("site")}>
                  CareerDrop only
                </Button>
                {google && (
                  <Button size="sm" variant="outline" onClick={() => consent("all")}>
                    Allow both
                  </Button>
                )}
              </div>
            </>
          )}
          <button className="underline" onClick={() => setOpen(false)}>
            Close
          </button>
        </aside>
      )}
    </div>
  );
}
