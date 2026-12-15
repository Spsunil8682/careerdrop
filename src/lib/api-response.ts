import { jobUrl } from "@/services/job.service";
import type { JobFullRow } from "@/repositories/job.repository";

type Summary = {
  id: string; slug: string; title: string; status: string; isFeatured: boolean; isDemo: boolean;
  location: string | null; workMode: string; employmentType: string;
  publishedAt: Date | null; updatedAt: Date; createdAt: Date;
  company: { name: string }; category: { slug: string } | null; source: { slug: string } | null;
};

const iso = (d: Date | null) => (d ? d.toISOString() : null);

/** `publicUrl` is only set once the job is actually live, so a draft never advertises a link that 404s. */
function links(job: { slug: string; id: string; status: string }) {
  return { publicUrl: job.status === "PUBLISHED" ? jobUrl(job.slug) : null };
}

export function apiJobSummary(job: Summary) {
  return {
    id: job.id,
    slug: job.slug,
    status: job.status,
    ...links(job),
    title: job.title,
    company: job.company.name,
    categorySlug: job.category?.slug ?? null,
    sourceSlug: job.source?.slug ?? null,
    location: job.location,
    workMode: job.workMode,
    employmentType: job.employmentType,
    isFeatured: job.isFeatured,
    isDemo: job.isDemo,
    publishedAt: iso(job.publishedAt),
    createdAt: job.createdAt.toISOString(),
    updatedAt: job.updatedAt.toISOString(),
  };
}

/** Full representation, shaped like the create payload so a client can read a job, tweak it and PATCH it back. */
export function apiJobFull(job: JobFullRow) {
  return {
    ...apiJobSummary(job),
    company: { name: job.company.name, websiteUrl: job.company.websiteUrl, logoUrl: job.company.logoUrl },
    description: job.description,
    responsibilities: job.responsibilities,
    qualifications: job.qualifications,
    skills: job.skills.map((s) => s.skill.name),
    applicationInstructions: job.applicationInstructions,
    experienceMin: job.experienceMin,
    experienceMax: job.experienceMax,
    salaryMin: job.salaryMin,
    salaryMax: job.salaryMax,
    salaryCurrency: job.salaryCurrency,
    salaryPeriod: job.salaryPeriod,
    city: job.city,
    state: job.state,
    country: job.country,
    sourceUrl: job.sourceUrl,
    originalPostedAt: iso(job.originalPostedAt),
    expiresAt: iso(job.expiresAt),
    seoTitle: job.seoTitle,
    seoDescription: job.seoDescription,
    applicationMethods: job.applicationMethods.map((m) => ({
      type: m.type,
      url: m.url,
      label: m.label,
      email: m.email,
      phone: m.phone,
      whatsappAuthorized: m.whatsappAuthorized,
      publicContactVerified: m.publicContactVerified,
      /** Whether visitors can see this method on the site. */
      visibleToPublic: m.publicContactVerified,
    })),
  };
}
