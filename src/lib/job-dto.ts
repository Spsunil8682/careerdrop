/**
 * Public shapes of a job. Built from database rows, and the only thing public pages and
 * cached functions ever see: private or unverified recruiter contacts are removed here.
 */
import type { ApplicationMethodType, EmploymentType, JobStatus, SalaryPeriod, WorkMode } from "@/config/options";
import type { JobCardRow, JobDetailRow } from "@/repositories/job.repository";
import { isMethodPublic } from "./job-rules";
import { formatExperience, formatSalary } from "./salary";

export interface PublicMethod {
  id: string;
  type: ApplicationMethodType;
  label: string | null;
  url: string | null;
  email: string | null;
  phone: string | null;
  whatsappAuthorized: boolean;
}

export interface PublicJob {
  id: string;
  slug: string;
  title: string;
  company: { name: string; slug: string; logoUrl: string | null; websiteUrl: string | null };
  category: { name: string; slug: string } | null;
  source: { name: string; slug: string } | null;
  skills: { name: string; slug: string }[];
  location: string | null;
  city: string | null;
  workMode: WorkMode;
  employmentType: EmploymentType;
  experienceMin: number | null;
  experienceMax: number | null;
  experienceText: string | null;
  salaryText: string | null;
  postedAt: Date | null;
  originalPostedAt: Date | null;
  publishedAt: Date | null;
  expiresAt: Date | null;
  isFeatured: boolean;
  isDemo: boolean;
  status: JobStatus;
}

export interface PublicJobDetail extends PublicJob {
  description: string;
  responsibilities: string[];
  qualifications: string[];
  applicationInstructions: string | null;
  sourceUrl: string | null;
  state: string | null;
  country: string | null;
  salaryMin: number | null;
  salaryMax: number | null;
  salaryCurrency: string | null;
  salaryPeriod: SalaryPeriod | null;
  seoTitle: string | null;
  seoDescription: string | null;
  updatedAt: Date;
  /** When this snapshot was built. Pages use it instead of reading the clock during prerender. */
  asOf: Date;
  /** Expired, or past its deadline as of `asOf`. */
  closed: boolean;
  companyDescription: string | null;
  applicationMethods: PublicMethod[];
}

export function toPublicJob(row: JobCardRow): PublicJob {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    company: { name: row.company.name, slug: row.company.slug, logoUrl: row.company.logoUrl, websiteUrl: row.company.websiteUrl },
    category: row.category ? { name: row.category.name, slug: row.category.slug } : null,
    source: row.source ? { name: row.source.name, slug: row.source.slug } : null,
    skills: row.skills.map((s) => s.skill),
    location: row.location,
    city: row.city,
    workMode: row.workMode,
    employmentType: row.employmentType,
    experienceMin: row.experienceMin,
    experienceMax: row.experienceMax,
    experienceText: formatExperience(row.experienceMin, row.experienceMax),
    salaryText: formatSalary(row),
    postedAt: row.postedAt,
    originalPostedAt: row.originalPostedAt,
    publishedAt: row.publishedAt,
    expiresAt: row.expiresAt,
    isFeatured: row.isFeatured,
    isDemo: row.isDemo,
    status: row.status,
  };
}

export function toPublicJobDetail(row: JobDetailRow, now = new Date()): PublicJobDetail {
  return {
    ...toPublicJob(row),
    description: row.description,
    responsibilities: row.responsibilities,
    qualifications: row.qualifications,
    applicationInstructions: row.applicationInstructions,
    sourceUrl: row.sourceUrl,
    state: row.state,
    country: row.country,
    salaryMin: row.salaryMin,
    salaryMax: row.salaryMax,
    salaryCurrency: row.salaryCurrency,
    salaryPeriod: row.salaryPeriod,
    seoTitle: row.seoTitle,
    seoDescription: row.seoDescription,
    updatedAt: row.updatedAt,
    asOf: now,
    closed: isJobClosed(row, now),
    companyDescription: row.company.description,
    applicationMethods: row.applicationMethods
      .filter(isMethodPublic)
      .map((m) => ({
        id: m.id,
        type: m.type,
        label: m.label,
        url: m.url,
        // Email and phone are only included for methods an admin verified as publicly shared.
        email: m.type === "EMAIL" ? m.email : null,
        phone: m.type === "PHONE" ? m.phone : null,
        whatsappAuthorized: m.type === "PHONE" && m.whatsappAuthorized,
      })),
  };
}

/** True when the job should be presented as closed. */
export function isJobClosed(job: { status: JobStatus; expiresAt: Date | null }, now = new Date()): boolean {
  return job.status === "EXPIRED" || (job.expiresAt != null && job.expiresAt <= now);
}
