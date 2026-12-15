import type { Job } from "@/types/job";

export interface ApplyMethod {
  kind: "url" | "linkedin" | "naukri" | "email";
  label: string;
  href: string;
  /** External links open in a new tab; mailto links do not. */
  external: boolean;
}

export function mailtoHref(job: Job, email: string): string {
  const subject = `Application for ${job.title} at ${job.company.name}`;
  return `mailto:${email}?subject=${encodeURIComponent(subject)}`;
}

/**
 * Apply options in priority order. The first entry drives the "Apply Now" button:
 * company link, then LinkedIn, then Naukri, then email (application address
 * before the recruiter's own).
 */
export function getApplyMethods(job: Job): ApplyMethod[] {
  const { application, recruiter } = job;
  const methods: ApplyMethod[] = [];

  if (application.url) {
    methods.push({
      kind: "url",
      label: "Apply on company site",
      href: application.url,
      external: true,
    });
  }
  if (application.linkedin) {
    methods.push({
      kind: "linkedin",
      label: "Apply on LinkedIn",
      href: application.linkedin,
      external: true,
    });
  }
  if (application.naukri) {
    methods.push({
      kind: "naukri",
      label: "Apply on Naukri",
      href: application.naukri,
      external: true,
    });
  }
  const email = application.email ?? recruiter.email;
  if (email) {
    methods.push({
      kind: "email",
      label: "Apply by email",
      href: mailtoHref(job, email),
      external: false,
    });
  }
  return methods;
}
