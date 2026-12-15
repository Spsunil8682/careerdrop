export type JobCategory =
  | "frontend"
  | "backend"
  | "full-stack"
  | "software-engineer"
  | "react"
  | "nextjs"
  | "angular"
  | "nodejs"
  | "python"
  | "java"
  | "devops"
  | "mobile";

export type ExperienceLevel = "fresher" | "0-2" | "2-4" | "4-6" | "6+";

export type JobType = "full-time" | "part-time" | "contract" | "internship";

export type WorkMode = "onsite" | "hybrid" | "remote";

export type JobStatus = "published" | "draft";

/** Every way a candidate can apply. All optional; at least one should be set. */
export interface ApplicationDetails {
  /** Company careers page / ATS link. */
  url?: string;
  linkedin?: string;
  naukri?: string;
  /** Address applications are emailed to. */
  email?: string;
  /** Free-text instructions shown above the apply options. */
  instructions?: string;
}

export interface RecruiterContact {
  name?: string;
  designation?: string;
  email?: string;
  phone?: string;
}

export interface Company {
  name: string;
  website?: string;
  about?: string;
}

export interface Job {
  id: string;
  slug: string;
  title: string;
  company: Company;
  location: string;
  workMode: WorkMode;
  jobType: JobType;
  category: JobCategory;
  experience: ExperienceLevel;
  /** Free text, e.g. "₹12–18 LPA". Omitted when not disclosed. */
  salary?: string;
  skills: string[];
  /** Plain text. Blank lines split paragraphs, "## " starts a heading, "- " a bullet. */
  description: string;
  application: ApplicationDetails;
  recruiter: RecruiterContact;
  featured: boolean;
  status: JobStatus;
  /** ISO timestamps. */
  postedAt: string;
  updatedAt: string;
}

/** Fields an admin supplies; id, slug and timestamps are assigned by the store. */
export type JobInput = Omit<Job, "id" | "slug" | "postedAt" | "updatedAt">;

export interface JobFilters {
  q?: string;
  categories?: JobCategory[];
  experience?: ExperienceLevel[];
  page?: number;
}

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}
