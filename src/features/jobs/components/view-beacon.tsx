"use client";
import { useEffect } from "react";
import { sendTrack } from "@/lib/track-client";

/** Counts one view per page load. Cached pages can't record views on the server, so the browser reports it. */
export function ViewBeacon({ jobId }: { jobId: string }) {
  useEffect(() => { sendTrack({ type: "view", jobId }); }, [jobId]);
  return null;
}
