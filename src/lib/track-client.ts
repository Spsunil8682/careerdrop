import type { Beacon } from "@/validators/events";

export function preference() {
  if (
    navigator.doNotTrack === "1" ||
    (navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl
  )
    return "blocked";
  return document.cookie.match(/(?:^|;\s*)cd_consent=(site|all|off)(?:;|$)/)?.[1];
}
function setCookie(name: string, value: string, seconds: number) {
  document.cookie =
    name +
    "=" +
    value +
    "; Path=/; SameSite=Lax; Max-Age=" +
    seconds +
    (location.protocol === "https:" ? "; Secure" : "");
}
export function consent(value: "site" | "all" | "off") {
  setCookie("cd_consent", value, 15552000);
  if (value === "off") {
    setCookie("cd_visitor", "", 0);
    setCookie("cd_session", "", 0);
  }
  window.dispatchEvent(new Event("cd-consent"));
}

const recent = new Map<string, number>();
export function trackEvent(event: Beacon) {
  try {
    if (!["site", "all"].includes(preference() ?? "") || location.pathname.startsWith("/admin")) return;
    if (!document.cookie.includes("cd_visitor=")) setCookie("cd_visitor", crypto.randomUUID(), 15552000);
    const session =
      document.cookie.match(/(?:^|;\s*)cd_session=(\d{10})(?:;|$)/)?.[1] ??
      String(Math.floor(Date.now() / 1000));
    setCookie("cd_session", session, 1800);
    const body = JSON.stringify(event);
    const now = Date.now();
    for (const [key, time] of recent) if (now - time > 1500) recent.delete(key);
    if (recent.has(body)) return;
    recent.set(body, now);
    if (navigator.sendBeacon?.("/api/track", new Blob([body], { type: "application/json" }))) return;
    void fetch("/api/track", {
      method: "POST",
      body,
      headers: { "content-type": "application/json" },
      keepalive: true,
      referrerPolicy: "no-referrer",
    }).catch(() => undefined);
  } catch {
    /* Storage and telemetry must never block navigation. */
  }
}
