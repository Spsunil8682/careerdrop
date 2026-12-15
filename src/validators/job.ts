import { z } from "zod";
import {
  APPLICATION_METHOD_TYPES,
  EMPLOYMENT_TYPES,
  SALARY_PERIODS,
  WORK_MODES,
} from "@/config/options";
import { normalizePhone } from "@/lib/url";
import {
  dateInput,
  emailString,
  optionalText,
  phoneString,
  safeUrl,
  slugString,
  stringList,
} from "./common";

export const applicationMethodSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("EXTERNAL_LINK"),
    url: safeUrl,
    label: optionalText(40),
  }),
  z.object({
    type: z.literal("EMAIL"),
    email: emailString,
    /** Confirm the address was shared publicly by the recruiter or company for applications. */
    publicContactVerified: z.boolean().default(false),
  }),
  z
    .object({
      type: z.literal("PHONE"),
      phone: phoneString,
      whatsappAuthorized: z.boolean().default(false),
      publicContactVerified: z.boolean().default(false),
    })
    .refine((m) => !m.whatsappAuthorized || normalizePhone(m.phone).startsWith("+"), {
      path: ["phone"],
      message: "Include the country code (for example +91…) to enable WhatsApp",
    }),
]);
export type ApplicationMethodInput = z.infer<typeof applicationMethodSchema>;

export const companySchema = z.object({
  name: z.string().trim().min(2, "Enter the company name").max(120),
  websiteUrl: safeUrl.nullish(),
  logoUrl: safeUrl.nullish(),
});

const year = z.number().int().min(0).max(40);
const money = z.number().int().min(0).max(1_000_000_000);

/**
 * Plain object shape for a job. Kept separate from the cross-field checks because Zod objects
 * with refinements cannot be made `.partial()`.
 */
export const jobObject = z.object({
  title: z.string().trim().min(3, "Enter the job title").max(160),
  company: companySchema,
  categorySlug: slugString.nullish(),
  description: z.string().trim().max(20_000).optional(),
  responsibilities: stringList(30, 500).optional(),
  qualifications: stringList(30, 500).optional(),
  skills: stringList(30, 50).optional(),
  applicationInstructions: optionalText(2000),

  experienceMin: year.nullish(),
  experienceMax: year.nullish(),

  salaryMin: money.nullish(),
  salaryMax: money.nullish(),
  salaryCurrency: z
    .string()
    .trim()
    .regex(/^[A-Za-z]{3}$/, "Use a 3-letter currency code such as INR")
    .transform((s) => s.toUpperCase())
    .nullish(),
  salaryPeriod: z.enum(SALARY_PERIODS).nullish(),

  location: optionalText(160),
  city: optionalText(80),
  state: optionalText(80),
  country: z
    .string()
    .trim()
    .regex(/^[A-Za-z]{2}$/, "Use a 2-letter country code such as IN")
    .transform((s) => s.toUpperCase())
    .nullish(),
  workMode: z.enum(WORK_MODES),
  employmentType: z.enum(EMPLOYMENT_TYPES),

  sourceSlug: slugString.nullish(),
  sourceUrl: safeUrl.nullish(),
  originalPostedAt: dateInput.nullish(),
  expiresAt: dateInput.nullish(),

  applicationMethods: z.array(applicationMethodSchema).max(6).optional(),
  isFeatured: z.boolean().optional(),
  seoTitle: optionalText(70),
  seoDescription: optionalText(160),
});

type Refinable = {
  experienceMin?: number | null;
  experienceMax?: number | null;
  salaryMin?: number | null;
  salaryMax?: number | null;
  salaryCurrency?: string | null;
  salaryPeriod?: string | null;
  originalPostedAt?: Date | null;
  expiresAt?: Date | null;
};

/** Cross-field rules shared by create and patch payloads. Only checks fields that are present. */
export function refineJob<T extends z.ZodType<Refinable>>(schema: T) {
  return schema.superRefine((v, ctx) => {
    const add = (path: string, message: string) => ctx.addIssue({ code: "custom", path: [path], message });
    if (v.experienceMin != null && v.experienceMax != null && v.experienceMax < v.experienceMin)
      add("experienceMax", "Maximum experience cannot be lower than the minimum");

    const hasSalary = v.salaryMin != null || v.salaryMax != null;
    if (hasSalary && v.salaryCurrency === null) add("salaryCurrency", "Add the currency (for example INR)");
    if (hasSalary && v.salaryPeriod === null) add("salaryPeriod", "Say whether the salary is per hour, day, month or year");
    if (v.salaryMin != null && v.salaryMax != null && v.salaryMax < v.salaryMin)
      add("salaryMax", "Maximum salary cannot be lower than the minimum");

    const tomorrow = Date.now() + 86_400_000;
    if (v.originalPostedAt && v.originalPostedAt.getTime() > tomorrow)
      add("originalPostedAt", "The original posting date cannot be in the future");
    if (v.originalPostedAt && v.expiresAt && v.expiresAt < v.originalPostedAt)
      add("expiresAt", "The deadline cannot be before the posting date");
  });
}

/** Full payload for creating a job. Used by the admin form and the API. */
export const jobPayloadSchema = refineJob(jobObject);
export type JobPayload = z.infer<typeof jobPayloadSchema>;

/** Partial payload for editing. Arrays, when present, replace the stored list. */
export const jobPatchSchema = refineJob(jobObject.partial());
export type JobPatch = z.infer<typeof jobPatchSchema>;

export { APPLICATION_METHOD_TYPES };
