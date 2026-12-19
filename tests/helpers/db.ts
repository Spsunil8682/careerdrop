import { db } from "@/lib/db";
import { ensureReferenceData } from "@/lib/reference-data";
import type { Actor } from "@/types/actor";
import { jobPayloadSchema, type JobPayload } from "@/validators/job";

export const admin: Actor = { type: "ADMIN", id: "admin-test", label: "admin@test.local" };

export async function resetDatabase() {
  await db.$executeRawUnsafe(
    `TRUNCATE TABLE "AnalyticsEvent","AuditLog","RateLimitBucket","IdempotencyRecord","ApiKey","JobReport","CommunityClick","ApplicationClick","JobView",
     "JobApplicationMethod","JobSkill","Job","Skill","JobSource","Category","Company","PlatformSettings","OAuthClient","Admin" RESTART IDENTITY CASCADE`,
  );
  await ensureReferenceData(db);
}

/** A valid, publishable payload. Parsed through the real schema so transforms are applied. */
export function payload(overrides: Record<string, unknown> = {}): JobPayload {
  return jobPayloadSchema.parse({
    title: "Frontend Developer",
    company: { name: "Acme Technologies Pvt Ltd" },
    categorySlug: "frontend-development",
    description:
      "We are looking for a frontend developer to build fast, accessible interfaces in React and TypeScript for our customers across India.",
    responsibilities: ["Build UI features", "Review code"],
    qualifications: ["2+ years of React"],
    skills: ["React", "TypeScript"],
    experienceMin: 2,
    experienceMax: 5,
    salaryMin: 1_200_000,
    salaryMax: 1_800_000,
    salaryCurrency: "INR",
    salaryPeriod: "YEAR",
    location: "Bengaluru, Karnataka, India",
    city: "Bengaluru",
    state: "Karnataka",
    country: "IN",
    workMode: "HYBRID",
    employmentType: "FULL_TIME",
    sourceSlug: "linkedin",
    sourceUrl: "https://www.linkedin.com/jobs/view/3912345678",
    applicationMethods: [{ type: "EXTERNAL_LINK", url: "https://careers.acme.example/jobs/frontend" }],
    ...overrides,
  });
}
