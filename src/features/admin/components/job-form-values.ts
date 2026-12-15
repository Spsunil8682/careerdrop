import type { ApplicationMethodType, EmploymentType, SalaryPeriod, WorkMode } from "@/config/options";
import type { JobFullRow } from "@/repositories/job.repository";

/** Everything the form edits, as strings, so inputs stay controlled and empty means "unknown". */
export interface MethodValues {
  type: ApplicationMethodType;
  url: string;
  label: string;
  email: string;
  phone: string;
  whatsappAuthorized: boolean;
  publicContactVerified: boolean;
}

export interface JobFormValues {
  title: string;
  companyName: string;
  companyWebsite: string;
  companyLogo: string;
  categorySlug: string;
  description: string;
  responsibilities: string;
  qualifications: string;
  skills: string;
  applicationInstructions: string;
  experienceMin: string;
  experienceMax: string;
  salaryMin: string;
  salaryMax: string;
  salaryCurrency: string;
  salaryPeriod: SalaryPeriod | "";
  location: string;
  city: string;
  state: string;
  country: string;
  workMode: WorkMode;
  employmentType: EmploymentType;
  sourceSlug: string;
  sourceUrl: string;
  originalPostedAt: string;
  expiresAt: string;
  isFeatured: boolean;
  seoTitle: string;
  seoDescription: string;
  methods: MethodValues[];
}

export const emptyMethod = (type: ApplicationMethodType = "EXTERNAL_LINK"): MethodValues => ({ type, url: "", label: "", email: "", phone: "", whatsappAuthorized: false, publicContactVerified: false });

export const EMPTY_JOB: JobFormValues = {
  title: "", companyName: "", companyWebsite: "", companyLogo: "", categorySlug: "", description: "", responsibilities: "", qualifications: "", skills: "",
  applicationInstructions: "", experienceMin: "", experienceMax: "", salaryMin: "", salaryMax: "", salaryCurrency: "INR", salaryPeriod: "", location: "", city: "", state: "",
  country: "IN", workMode: "ONSITE", employmentType: "FULL_TIME", sourceSlug: "", sourceUrl: "", originalPostedAt: "", expiresAt: "", isFeatured: false, seoTitle: "", seoDescription: "",
  methods: [emptyMethod()],
};

const day = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : "");

export function rowToValues(job: JobFullRow): JobFormValues {
  return {
    title: job.title, companyName: job.company.name, companyWebsite: job.company.websiteUrl ?? "", companyLogo: job.company.logoUrl ?? "",
    categorySlug: job.category?.slug ?? "", description: job.description, responsibilities: job.responsibilities.join("\n"), qualifications: job.qualifications.join("\n"),
    skills: job.skills.map((s) => s.skill.name).join(", "), applicationInstructions: job.applicationInstructions ?? "",
    experienceMin: job.experienceMin?.toString() ?? "", experienceMax: job.experienceMax?.toString() ?? "", salaryMin: job.salaryMin?.toString() ?? "", salaryMax: job.salaryMax?.toString() ?? "",
    salaryCurrency: job.salaryCurrency ?? "INR", salaryPeriod: job.salaryPeriod ?? "", location: job.location ?? "", city: job.city ?? "", state: job.state ?? "", country: job.country ?? "",
    workMode: job.workMode, employmentType: job.employmentType, sourceSlug: job.source?.slug ?? "", sourceUrl: job.sourceUrl ?? "",
    originalPostedAt: day(job.originalPostedAt), expiresAt: day(job.expiresAt), isFeatured: job.isFeatured, seoTitle: job.seoTitle ?? "", seoDescription: job.seoDescription ?? "",
    methods: job.applicationMethods.length
      ? job.applicationMethods.map((m) => ({ type: m.type, url: m.url ?? "", label: m.label ?? "", email: m.email ?? "", phone: m.phone ?? "", whatsappAuthorized: m.whatsappAuthorized, publicContactVerified: m.publicContactVerified }))
      : [emptyMethod()],
  };
}

const orNull = (s: string) => (s.trim() === "" ? null : s.trim());
const num = (s: string) => (s.trim() === "" ? null : Number(s));
const lines = (s: string) => s.split("\n").map((l) => l.trim()).filter(Boolean);

/** Turns form strings into the payload the server validates. Blank means unknown (null), never a guess. */
export function valuesToPayload(v: JobFormValues) {
  const hasSalary = v.salaryMin.trim() !== "" || v.salaryMax.trim() !== "";
  return {
    title: v.title,
    company: { name: v.companyName, websiteUrl: orNull(v.companyWebsite), logoUrl: orNull(v.companyLogo) },
    categorySlug: orNull(v.categorySlug),
    description: v.description,
    responsibilities: lines(v.responsibilities),
    qualifications: lines(v.qualifications),
    skills: v.skills.split(",").map((s) => s.trim()).filter(Boolean),
    applicationInstructions: orNull(v.applicationInstructions),
    experienceMin: num(v.experienceMin),
    experienceMax: num(v.experienceMax),
    salaryMin: num(v.salaryMin),
    salaryMax: num(v.salaryMax),
    salaryCurrency: hasSalary ? orNull(v.salaryCurrency) : null,
    salaryPeriod: hasSalary ? (v.salaryPeriod || null) : null,
    location: orNull(v.location), city: orNull(v.city), state: orNull(v.state), country: orNull(v.country),
    workMode: v.workMode,
    employmentType: v.employmentType,
    sourceSlug: orNull(v.sourceSlug),
    sourceUrl: orNull(v.sourceUrl),
    originalPostedAt: orNull(v.originalPostedAt),
    expiresAt: orNull(v.expiresAt),
    isFeatured: v.isFeatured,
    seoTitle: orNull(v.seoTitle),
    seoDescription: orNull(v.seoDescription),
    applicationMethods: v.methods
      .filter((m) => (m.type === "EXTERNAL_LINK" ? m.url.trim() : m.type === "EMAIL" ? m.email.trim() : m.phone.trim()))
      .map((m) =>
        m.type === "EXTERNAL_LINK" ? { type: m.type, url: m.url, label: orNull(m.label) }
        : m.type === "EMAIL" ? { type: m.type, email: m.email, publicContactVerified: m.publicContactVerified }
        : { type: m.type, phone: m.phone, whatsappAuthorized: m.whatsappAuthorized, publicContactVerified: m.publicContactVerified },
      ),
  };
}

/** Maps the server's payload field paths (e.g. "company.name", "applicationMethods.1.email") to form fields. */
export function payloadPathToField(path: string): string {
  if (path === "company.name") return "companyName";
  if (path === "company.websiteUrl") return "companyWebsite";
  if (path === "company.logoUrl") return "companyLogo";
  const m = /^applicationMethods\.(\d+)\.(\w+)$/.exec(path);
  if (m) return `methods.${m[1]}.${m[2]}`;
  if (path === "applicationMethods") return "methods";
  return path;
}
