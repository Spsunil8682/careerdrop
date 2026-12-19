"use client";
import { useEffect } from "react";
import { trackEvent } from "@/lib/track-client";

export function ViewBeacon({
  jobId,
  interviewId,
}: { jobId: string; interviewId?: never } | { interviewId: string; jobId?: never }) {
  useEffect(() => {
    const send = () => {
      if (jobId) trackEvent({ kind: "job_view", jobId });
      if (interviewId) trackEvent({ kind: "interview_view", interviewId });
    };
    send();
    window.addEventListener("cd-consent", send);
    return () => window.removeEventListener("cd-consent", send);
  }, [jobId, interviewId]);
  return null;
}
