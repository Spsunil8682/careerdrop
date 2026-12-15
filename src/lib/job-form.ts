import {
  CATEGORIES,
  EXPERIENCE_LEVELS,
  JOB_TYPES,
  WORK_MODES,
  isOneOf,
} from "./constants";
import { isEmail, isHttpUrl } from "./utils";
import type { Job, JobInput, JobStatus } from "@/types/job";

/** Flat string values, one per form field. Shared by the form and its validation. */
export type JobFormValues = Record<(typeof FIELD_NAMES)[number], string>;

export const FIELD_NAMES = [
  "title",
  "companyName",
  "companyWebsite",
  "companyAbout",
  "location",
  "workMode",
  "jobType",
  "category",
  "experience",
  "salary",
  "skills",
  "description",
  "applyUrl",
  "applyLinkedin",
  "applyNaukri",
  "applyEmail",
  "applyInstructions",
  "recruiterName",
  "recruiterDesignation",
  "recruiterEmail",
  "recruiterPhone",
  "featured",
] as const;

export type JobFormErrors = Partial<Record<keyof JobFormValues | "application", string>>;

export const EMPTY_JOB_FORM: JobFormValues = {
  ...(Object.fromEntries(FIELD_NAMES.map((name) => [name, ""])) as JobFormValues),
  workMode: "onsite",
  jobType: "full-time",
  category: "frontend",
  experience: "0-2",
};

export function jobToFormValues(job: Job): JobFormValues {
  return {
    title: job.title,
    companyName: job.company.name,
    companyWebsite: job.company.website ?? "",
    companyAbout: job.company.about ?? "",
    location: job.location,
    workMode: job.workMode,
    jobType: job.jobType,
    category: job.category,
    experience: job.experience,
    salary: job.salary ?? "",
    skills: job.skills.join(", "),
    description: job.description,
    applyUrl: job.application.url ?? "",
    applyLinkedin: job.application.linkedin ?? "",
    applyNaukri: job.application.naukri ?? "",
    applyEmail: job.application.email ?? "",
    applyInstructions: job.application.instructions ?? "",
    recruiterName: job.recruiter.name ?? "",
    recruiterDesignation: job.recruiter.designation ?? "",
    recruiterEmail: job.recruiter.email ?? "",
    recruiterPhone: job.recruiter.phone ?? "",
    featured: job.featured ? "on" : "",
  };
}

export function readJobForm(formData: FormData): JobFormValues {
  return Object.fromEntries(
    FIELD_NAMES.map((name) => {
      const value = formData.get(name);
      return [name, typeof value === "string" ? value.trim() : ""];
    }),
  ) as JobFormValues;
}

const MAX = { short: 150, long: 10_000 };

/** Validates form values and, when valid, converts them to a JobInput. */
export function validateJobForm(
  v: JobFormValues,
  status: JobStatus,
): { ok: true; input: JobInput } | { ok: false; errors: JobFormErrors } {
  const errors: JobFormErrors = {};

  const required = (field: keyof JobFormValues, label: string) => {
    if (!v[field]) errors[field] = `Enter the ${label}.`;
  };
  required("title", "job title");
  required("companyName", "company name");
  required("location", "location");
  required("description", "job description");

  for (const field of FIELD_NAMES) {
    const limit = field === "description" || field === "companyAbout" || field === "applyInstructions" ? MAX.long : MAX.short * 2;
    if (v[field].length > limit) errors[field] = `Keep this under ${limit} characters.`;
  }

  if (!isOneOf(WORK_MODES, v.workMode)) errors.workMode = "Choose a work mode.";
  if (!isOneOf(JOB_TYPES, v.jobType)) errors.jobType = "Choose a job type.";
  if (!isOneOf(CATEGORIES, v.category)) errors.category = "Choose a category.";
  if (!isOneOf(EXPERIENCE_LEVELS, v.experience)) errors.experience = "Choose an experience level.";

  const url = (field: "companyWebsite" | "applyUrl" | "applyLinkedin" | "applyNaukri") => {
    if (v[field] && !isHttpUrl(v[field]))
      errors[field] = "Enter a full link starting with https://";
  };
  url("companyWebsite");
  url("applyUrl");
  url("applyLinkedin");
  url("applyNaukri");

  const email = (field: "applyEmail" | "recruiterEmail") => {
    if (v[field] && !isEmail(v[field])) errors[field] = "Enter a valid email address.";
  };
  email("applyEmail");
  email("recruiterEmail");

  if (v.recruiterPhone && !/^\+?[\d\s()-]{7,20}$/.test(v.recruiterPhone))
    errors.recruiterPhone = "Enter a valid phone number.";

  const hasApplyMethod =
    v.applyUrl || v.applyLinkedin || v.applyNaukri || v.applyEmail || v.recruiterEmail || v.recruiterPhone;
  if (!hasApplyMethod)
    errors.application =
      "Add at least one way to apply: a link, an email address or a recruiter phone number.";

  if (Object.keys(errors).length > 0) return { ok: false, errors };

  const opt = (value: string) => value || undefined;
  const skills = [...new Set(v.skills.split(",").map((s) => s.trim()).filter(Boolean))];

  return {
    ok: true,
    input: {
      title: v.title,
      company: {
        name: v.companyName,
        website: opt(v.companyWebsite),
        about: opt(v.companyAbout),
      },
      location: v.location,
      workMode: v.workMode as JobInput["workMode"],
      jobType: v.jobType as JobInput["jobType"],
      category: v.category as JobInput["category"],
      experience: v.experience as JobInput["experience"],
      salary: opt(v.salary),
      skills,
      description: v.description,
      application: {
        url: opt(v.applyUrl),
        linkedin: opt(v.applyLinkedin),
        naukri: opt(v.applyNaukri),
        email: opt(v.applyEmail),
        instructions: opt(v.applyInstructions),
      },
      recruiter: {
        name: opt(v.recruiterName),
        designation: opt(v.recruiterDesignation),
        email: opt(v.recruiterEmail),
        phone: opt(v.recruiterPhone),
      },
      featured: v.featured === "on",
      status,
    },
  };
}
