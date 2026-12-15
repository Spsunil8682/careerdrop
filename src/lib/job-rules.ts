/**
 * Rules for when a job is safe to show publicly. Pure functions; no database access.
 */
import type { ApplicationMethodType } from "@/config/options";

export interface PublishCheckInput {
  title: string;
  companyName: string | null | undefined;
  description: string | null | undefined;
  hasCategory: boolean;
  applicationMethods: {
    type: ApplicationMethodType;
    url?: string | null;
    email?: string | null;
    phone?: string | null;
    publicContactVerified: boolean;
  }[];
}

export interface PublishIssue {
  field: "title" | "company" | "description" | "category" | "applicationMethods";
  message: string;
}

export const MIN_DESCRIPTION_LENGTH = 80;

/** Whether a method may be shown to visitors. Emails and phone numbers need admin verification. */
export function isMethodPublic(m: PublishCheckInput["applicationMethods"][number]): boolean {
  if (m.type === "EXTERNAL_LINK") return Boolean(m.url);
  if (m.type === "EMAIL") return Boolean(m.email) && m.publicContactVerified;
  return Boolean(m.phone) && m.publicContactVerified;
}

export function getPublishIssues(job: PublishCheckInput): PublishIssue[] {
  const issues: PublishIssue[] = [];
  if (!job.title.trim()) issues.push({ field: "title", message: "Add a job title." });
  if (!job.companyName?.trim()) issues.push({ field: "company", message: "Add the company name." });
  if ((job.description?.trim().length ?? 0) < MIN_DESCRIPTION_LENGTH)
    issues.push({
      field: "description",
      message: `Add the job description (at least ${MIN_DESCRIPTION_LENGTH} characters) so visitors and search engines see real content.`,
    });
  if (!job.hasCategory) issues.push({ field: "category", message: "Choose a category." });

  const usable = job.applicationMethods.filter(isMethodPublic);
  if (usable.length === 0) {
    const unverified = job.applicationMethods.some((m) => m.type !== "EXTERNAL_LINK");
    issues.push({
      field: "applicationMethods",
      message: unverified
        ? "Add an application link, or confirm that the recruiter's email or phone number was shared publicly. Unverified contacts are never shown."
        : "Add at least one way to apply: an application link, a verified email or a verified phone number.",
    });
  }
  return issues;
}
