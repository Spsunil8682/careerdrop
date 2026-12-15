/**
 * Fixed vocabularies shared by the UI, validators, API and database.
 * Plain constants (no Prisma imports) so client components can use them.
 */

export const WORK_MODES = ["ONSITE", "HYBRID", "REMOTE"] as const;
export type WorkMode = (typeof WORK_MODES)[number];
export const WORK_MODE_LABELS: Record<WorkMode, string> = {
  ONSITE: "On-site",
  HYBRID: "Hybrid",
  REMOTE: "Remote",
};

export const EMPLOYMENT_TYPES = ["FULL_TIME", "PART_TIME", "CONTRACT", "INTERNSHIP"] as const;
export type EmploymentType = (typeof EMPLOYMENT_TYPES)[number];
export const EMPLOYMENT_TYPE_LABELS: Record<EmploymentType, string> = {
  FULL_TIME: "Full-time",
  PART_TIME: "Part-time",
  CONTRACT: "Contract",
  INTERNSHIP: "Internship",
};

export const JOB_STATUSES = ["DRAFT", "PUBLISHED", "EXPIRED", "ARCHIVED"] as const;
export type JobStatus = (typeof JOB_STATUSES)[number];
export const JOB_STATUS_LABELS: Record<JobStatus, string> = {
  DRAFT: "Draft",
  PUBLISHED: "Published",
  EXPIRED: "Expired",
  ARCHIVED: "Archived",
};

export const SALARY_PERIODS = ["HOUR", "DAY", "MONTH", "YEAR"] as const;
export type SalaryPeriod = (typeof SALARY_PERIODS)[number];
export const SALARY_PERIOD_LABELS: Record<SalaryPeriod, string> = {
  HOUR: "hour",
  DAY: "day",
  MONTH: "month",
  YEAR: "year",
};

export const APPLICATION_METHOD_TYPES = ["EXTERNAL_LINK", "EMAIL", "PHONE"] as const;
export type ApplicationMethodType = (typeof APPLICATION_METHOD_TYPES)[number];

export const SOURCE_TYPES = ["JOB_BOARD", "COMPANY_SITE", "RECRUITER_POST", "SOCIAL", "OTHER"] as const;
export type SourceType = (typeof SOURCE_TYPES)[number];
export const SOURCE_TYPE_LABELS: Record<SourceType, string> = {
  JOB_BOARD: "Job board",
  COMPANY_SITE: "Company site",
  RECRUITER_POST: "Recruiter post",
  SOCIAL: "Social media",
  OTHER: "Other",
};

export const COMMUNITY_CHANNELS = ["WHATSAPP", "TELEGRAM"] as const;
export type CommunityChannel = (typeof COMMUNITY_CHANNELS)[number];
export const COMMUNITY_CHANNEL_LABELS: Record<CommunityChannel, string> = {
  WHATSAPP: "WhatsApp",
  TELEGRAM: "Telegram",
};

export const REPORT_REASONS = ["EXPIRED", "SUSPICIOUS", "INCORRECT_INFO", "DUPLICATE", "OTHER"] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];
export const REPORT_REASON_LABELS: Record<ReportReason, string> = {
  EXPIRED: "Job has expired or been filled",
  SUSPICIOUS: "Looks suspicious or like a scam",
  INCORRECT_INFO: "Information is incorrect",
  DUPLICATE: "Duplicate listing",
  OTHER: "Something else",
};

export const REPORT_STATUSES = ["OPEN", "RESOLVED", "DISMISSED"] as const;
export type ReportStatus = (typeof REPORT_STATUSES)[number];

export const API_SCOPES = ["jobs:read", "jobs:write", "jobs:publish", "jobs:expire"] as const;
export type ApiScope = (typeof API_SCOPES)[number];
export const API_SCOPE_LABELS: Record<ApiScope, string> = {
  "jobs:read": "Read and search jobs, check duplicates",
  "jobs:write": "Create and edit jobs (drafts)",
  "jobs:publish": "Publish jobs",
  "jobs:expire": "Mark jobs as expired",
};

/** Experience buckets used by the listing filter. A job matches when its range overlaps the bucket. */
export const EXPERIENCE_BUCKETS = [
  { id: "fresher", label: "Fresher", min: 0, max: 0 },
  { id: "0-2", label: "0–2 years", min: 0, max: 2 },
  { id: "2-5", label: "2–5 years", min: 2, max: 5 },
  { id: "5-8", label: "5–8 years", min: 5, max: 8 },
  { id: "8+", label: "8+ years", min: 8, max: 99 },
] as const;
export type ExperienceBucketId = (typeof EXPERIENCE_BUCKETS)[number]["id"];

/** Minimum salary options (INR lakhs per annum). */
export const SALARY_FILTER_LPA = [3, 6, 10, 15, 25, 40] as const;

export const POSTED_WITHIN_OPTIONS = [
  { value: 1, label: "Last 24 hours" },
  { value: 3, label: "Last 3 days" },
  { value: 7, label: "Last 7 days" },
  { value: 30, label: "Last 30 days" },
] as const;

export const JOBS_PAGE_SIZE = 12;

/** Categories created by the seed script. All are editable from the admin dashboard. */
export const DEFAULT_CATEGORIES = [
  "Frontend Development",
  "Backend Development",
  "Full Stack Development",
  "Software Development Engineer",
  "React.js and Next.js",
  "Node.js",
  "Java",
  "Python",
  "Mobile Development",
  "AI and Machine Learning",
  "Data Engineering",
  "Data Science",
  "Data Analytics",
  "DevOps and Cloud",
  "QA and SDET",
  "UI/UX Design",
  "Cybersecurity",
  "Internships",
  "Fresher Jobs",
] as const;

/** Category slugs that have dedicated landing pages instead of /jobs/category/[slug]. */
export const SPECIAL_CATEGORY_ROUTES: Record<string, string> = {
  internships: "/internships",
  "fresher-jobs": "/fresher-jobs",
};

export const DEFAULT_SOURCES = [
  { name: "LinkedIn", slug: "linkedin", type: "JOB_BOARD", baseUrl: "https://www.linkedin.com" },
  { name: "Naukri", slug: "naukri", type: "JOB_BOARD", baseUrl: "https://www.naukri.com" },
  { name: "Indeed", slug: "indeed", type: "JOB_BOARD", baseUrl: "https://in.indeed.com" },
  { name: "Company website", slug: "company-website", type: "COMPANY_SITE", baseUrl: null },
  { name: "Recruiter post", slug: "recruiter-post", type: "RECRUITER_POST", baseUrl: null },
  { name: "Other", slug: "other", type: "OTHER", baseUrl: null },
] as const;
