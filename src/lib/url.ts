const TRACKING_PARAM =
  /^(utm_.+|fbclid|gclid|msclkid|mc_cid|mc_eid|ref|refid|referrer|trk|trackingid|originalsubdomain|ebp|lipi|_hsenc|_hsmi)$/i;

function parse(raw: string): URL | null {
  try {
    return new URL(raw.trim());
  } catch {
    return null;
  }
}

function isPrivateHost(host: string): boolean {
  const h = host.toLowerCase();
  if (h === "localhost" || h.endsWith(".localhost") || h.endsWith(".local") || h.endsWith(".internal")) return true;
  // IP literals are never legitimate application links.
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(h) || h.includes(":") || h.startsWith("[")) return true;
  return !h.includes(".");
}

/**
 * True for absolute https URLs to a public hostname. Rejects javascript:, data:, http:,
 * credentials in the URL, localhost/private hosts and IP literals.
 */
export function isSafeExternalUrl(raw: string): boolean {
  if (raw.length > 2048) return false;
  const url = parse(raw);
  if (!url) return false;
  if (url.protocol !== "https:") return false;
  if (url.username || url.password) return false;
  return !isPrivateHost(url.hostname);
}

/**
 * Canonical key for "is this the same posting?". Ignores scheme, www, fragments, tracking
 * parameters and trailing slashes, and reduces LinkedIn/Indeed links to their job id.
 */
export function normalizeUrlKey(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const url = parse(raw);
  if (!url || !/^https?:$/.test(url.protocol)) return null;
  const host = url.hostname.toLowerCase().replace(/^www\./, "");
  const path = url.pathname.replace(/\/+$/, "");

  if (host.endsWith("linkedin.com")) {
    const id = path.match(/\/jobs\/view\/(?:[^/]*-)?(\d{6,})/)?.[1] ?? url.searchParams.get("currentJobId");
    if (id) return `linkedin.com/jobs/view/${id}`;
  }
  if (host.endsWith("indeed.com")) {
    const jk = url.searchParams.get("jk") ?? url.searchParams.get("vjk");
    if (jk) return `indeed.com/viewjob?jk=${jk}`;
  }

  const params = [...url.searchParams.entries()]
    .filter(([k]) => !TRACKING_PARAM.test(k))
    .sort(([a], [b]) => a.localeCompare(b));
  const query = params.length ? `?${new URLSearchParams(params).toString()}` : "";
  return `${host}${path}${query}`;
}

/** Friendly platform name for a link, from its hostname. */
export function platformFromUrl(raw: string): string {
  const host = parse(raw)?.hostname.toLowerCase().replace(/^www\./, "") ?? "";
  if (host.endsWith("linkedin.com")) return "LinkedIn";
  if (host.endsWith("naukri.com")) return "Naukri";
  if (host.endsWith("indeed.com")) return "Indeed";
  if (host.endsWith("wellfound.com") || host.endsWith("angel.co")) return "Wellfound";
  if (host.endsWith("glassdoor.com") || host.endsWith("glassdoor.co.in")) return "Glassdoor";
  return host ? "Company website" : "Website";
}

export function hostOf(raw: string | null | undefined): string | null {
  if (!raw) return null;
  return parse(raw)?.hostname.toLowerCase().replace(/^www\./, "") ?? null;
}

/** Digits (and a leading +) only. */
export function normalizePhone(raw: string): string {
  const trimmed = raw.trim();
  return (trimmed.startsWith("+") ? "+" : "") + trimmed.replace(/\D/g, "");
}

export function isValidPhone(raw: string): boolean {
  const digits = raw.replace(/\D/g, "");
  return digits.length >= 8 && digits.length <= 15 && /^[+\d\s().-]+$/.test(raw);
}

export function whatsappLink(phone: string, text?: string): string | null {
  const normalized = normalizePhone(phone);
  if (!normalized.startsWith("+")) return null; // wa.me needs a country code
  const query = text ? `?text=${encodeURIComponent(text)}` : "";
  return `https://wa.me/${normalized.slice(1)}${query}`;
}
