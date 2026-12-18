export const SITE = {
  name: "CareerDrop",
  tagline: "Fresh Jobs. Better Careers.",
  description:
    "Discover the latest tech jobs from multiple platforms, all in one place. Curated frontend, backend, full stack, data, DevOps and fresher jobs with direct application links.",
  /** Timezone used to bucket analytics by day and format dates for visitors. */
  timeZone: "Asia/Kolkata",
  locale: "en-IN",
} as const;

/** Public origin without a trailing slash. */
export function siteUrl(): string {
  const fromEnv =
    process.env.NEXT_PUBLIC_SITE_URL ??
    (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : undefined);
  return (fromEnv ?? "http://localhost:3000").replace(/\/+$/, "");
}

export function absoluteUrl(path = "/"): string {
  return `${siteUrl()}${path.startsWith("/") ? path : `/${path}`}`;
}

export const MAIN_NAV = [
  { href: "/", label: "Home" },
  { href: "/jobs", label: "Explore Jobs" },
  { href: "/remote-jobs", label: "Remote Jobs" },
  { href: "/fresher-jobs", label: "Fresher Jobs" },
  { href: "/internships", label: "Internships" },
  { href: "/interviews", label: "Interviews" },
] as const;

export const LEGAL_NAV = [
  { href: "/about", label: "About Us" },
  { href: "/contact", label: "Contact Us" },
  { href: "/privacy-policy", label: "Privacy Policy" },
  { href: "/terms", label: "Terms and Conditions" },
  { href: "/disclaimer", label: "Disclaimer" },
  { href: "/report-job", label: "Report a Job" },
] as const;

export const COMMUNITY_CTA = "Get instant job alerts. Join our community and never miss your next opportunity.";
