/** Fire-and-forget analytics beacon. Sends only ids, never personal data. */
export function sendTrack(payload: { type: "view"; jobId: string } | { type: "apply"; methodId: string }): void {
  try {
    const body = JSON.stringify(payload);
    if (typeof navigator.sendBeacon === "function") {
      if (navigator.sendBeacon("/api/track", new Blob([body], { type: "application/json" }))) return;
    }
    void fetch("/api/track", { method: "POST", body, headers: { "content-type": "application/json" }, keepalive: true });
  } catch {
    // Analytics must never break the page.
  }
}
