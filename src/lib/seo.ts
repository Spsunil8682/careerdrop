import type { Metadata } from "next";
import { SITE, absoluteUrl } from "@/config/site";
import type { EmploymentType, SalaryPeriod } from "@/config/options";
import { isJobClosed, type PublicJobDetail } from "./job-dto";
import { escapeHtml, truncate } from "./text";

/* ───────────── Metadata ───────────── */

export interface MetaInput {
  title: string;
  description: string;
  /** Path starting with "/", used for the canonical URL. */
  path: string;
  image?: string;
  noindex?: boolean;
  type?: "website" | "article";
}

/** Title is passed through the root template ("%s | CareerDrop") unless `absolute` is wanted. */
export function buildMetadata({ title, description, path, image, noindex, type = "website" }: MetaInput): Metadata {
  const url = absoluteUrl(path);
  const desc = truncate(description, 160);
  const images = image
    ? [{ url: image }]
    : [{ url: absoluteUrl("/careerdrop-share.png"), width: 1200, height: 630, alt: `${SITE.name} — ${SITE.tagline}` }];
  return {
    title,
    description: desc,
    alternates: { canonical: url },
    robots: noindex ? { index: false, follow: true } : undefined,
    openGraph: { title, description: desc, url, siteName: SITE.name, type, locale: "en_IN", images },
    twitter: { card: "summary_large_image", title, description: desc, images },
  };
}

/* ───────────── Structured data ───────────── */

export function breadcrumbJsonLd(items: { name: string; url: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, i) => ({ "@type": "ListItem", position: i + 1, name: item.name, item: item.url })),
  };
}

export function websiteJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: SITE.name,
    url: absoluteUrl("/"),
    description: SITE.description,
    potentialAction: { "@type": "SearchAction", target: `${absoluteUrl("/jobs")}?q={search_term_string}`, "query-input": "required name=search_term_string" },
  };
}

export function organizationJsonLd() {
  return { "@context": "https://schema.org", "@type": "Organization", name: SITE.name, url: absoluteUrl("/"), logo: absoluteUrl("/icon.svg"), slogan: SITE.tagline };
}

const EMPLOYMENT: Record<EmploymentType, string> = { FULL_TIME: "FULL_TIME", PART_TIME: "PART_TIME", CONTRACT: "CONTRACTOR", INTERNSHIP: "INTERN" };
const UNIT: Record<SalaryPeriod, string> = { HOUR: "HOUR", DAY: "DAY", MONTH: "MONTH", YEAR: "YEAR" };

/** Visible job content as HTML for the `description` property. All text is escaped. */
export function jobDescriptionHtml(job: Pick<PublicJobDetail, "description" | "responsibilities" | "qualifications">): string {
  const paragraphs = job.description
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => `<p>${escapeHtml(p).replace(/\n/g, "<br>")}</p>`);
  const list = (title: string, items: string[]) =>
    items.length ? [`<p><strong>${title}</strong></p>`, `<ul>${items.map((i) => `<li>${escapeHtml(i)}</li>`).join("")}</ul>`] : [];
  return [...paragraphs, ...list("Responsibilities", job.responsibilities), ...list("Qualifications", job.qualifications)].join("");
}

/**
 * Google only accepts JobPosting markup for real, open jobs with a posting date, a company, a
 * description and a location (or remote with a country). Anything less would mark up content
 * that isn't there, so such jobs get no JobPosting data at all.
 */
export function jobPostingEligibility(job: PublicJobDetail, now = job.asOf): { eligible: boolean; reason?: string } {
  if (job.status !== "PUBLISHED") return { eligible: false, reason: "not published" };
  if (isJobClosed(job, now)) return { eligible: false, reason: "closed" };
  if (job.isDemo) return { eligible: false, reason: "demo job" };
  if (job.description.trim().length < 80) return { eligible: false, reason: "description too short" };
  if (!(job.originalPostedAt ?? job.publishedAt ?? job.postedAt)) return { eligible: false, reason: "no posting date" };
  if (!job.country) return { eligible: false, reason: "no country" };
  if (job.workMode !== "REMOTE" && !job.city && !job.state) return { eligible: false, reason: "no locality" };
  return { eligible: true };
}

export function jobPostingJsonLd(job: PublicJobDetail, now = job.asOf) {
  if (!jobPostingEligibility(job, now).eligible) return null;
  const posted = (job.originalPostedAt ?? job.publishedAt ?? job.postedAt)!;
  const address = { "@type": "PostalAddress", addressLocality: job.city ?? undefined, addressRegion: job.state ?? undefined, addressCountry: job.country! };

  const hasSalary = (job.salaryMin != null || job.salaryMax != null) && job.salaryCurrency && job.salaryPeriod;
  return {
    "@context": "https://schema.org",
    "@type": "JobPosting",
    title: job.title,
    description: jobDescriptionHtml(job),
    datePosted: posted.toISOString().slice(0, 10),
    validThrough: job.expiresAt?.toISOString(),
    employmentType: EMPLOYMENT[job.employmentType],
    hiringOrganization: {
      "@type": "Organization",
      name: job.company.name,
      sameAs: job.company.websiteUrl ?? undefined,
      logo: job.company.logoUrl ?? undefined,
    },
    ...(job.workMode === "REMOTE"
      ? { jobLocationType: "TELECOMMUTE", applicantLocationRequirements: { "@type": "Country", name: job.country } }
      : { jobLocation: { "@type": "Place", address } }),
    baseSalary: hasSalary
      ? {
          "@type": "MonetaryAmount",
          currency: job.salaryCurrency,
          value: { "@type": "QuantitativeValue", minValue: job.salaryMin ?? undefined, maxValue: job.salaryMax ?? undefined, unitText: UNIT[job.salaryPeriod!] },
        }
      : undefined,
    experienceRequirements: job.experienceMin ? { "@type": "OccupationalExperienceRequirements", monthsOfExperience: job.experienceMin * 12 } : undefined,
    skills: job.skills.length ? job.skills.map((s) => s.name).join(", ") : undefined,
    identifier: { "@type": "PropertyValue", name: job.company.name, value: job.id },
    url: absoluteUrl(`/jobs/${job.slug}`),
    // Visitors apply on the employer's own page, not on CareerDrop.
    directApply: false,
  };
}
