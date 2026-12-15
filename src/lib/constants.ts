import type {
  ExperienceLevel,
  JobCategory,
  JobType,
  WorkMode,
} from "@/types/job";

export const SITE_NAME = "DevPulse";
export const JOBS_PAGE_SIZE = 8;

export const CATEGORIES: { value: JobCategory; label: string }[] = [
  { value: "frontend", label: "Frontend" },
  { value: "backend", label: "Backend" },
  { value: "full-stack", label: "Full Stack" },
  { value: "software-engineer", label: "Software Engineer" },
  { value: "react", label: "React" },
  { value: "nextjs", label: "Next.js" },
  { value: "angular", label: "Angular" },
  { value: "nodejs", label: "Node.js" },
  { value: "python", label: "Python" },
  { value: "java", label: "Java" },
  { value: "devops", label: "DevOps" },
  { value: "mobile", label: "Mobile" },
];

export const EXPERIENCE_LEVELS: { value: ExperienceLevel; label: string }[] = [
  { value: "fresher", label: "Fresher" },
  { value: "0-2", label: "0–2 years" },
  { value: "2-4", label: "2–4 years" },
  { value: "4-6", label: "4–6 years" },
  { value: "6+", label: "6+ years" },
];

export const JOB_TYPES: { value: JobType; label: string }[] = [
  { value: "full-time", label: "Full-time" },
  { value: "part-time", label: "Part-time" },
  { value: "contract", label: "Contract" },
  { value: "internship", label: "Internship" },
];

export const WORK_MODES: { value: WorkMode; label: string }[] = [
  { value: "onsite", label: "On-site" },
  { value: "hybrid", label: "Hybrid" },
  { value: "remote", label: "Remote" },
];

function labelOf<T extends string>(
  options: { value: T; label: string }[],
  value: T,
): string {
  return options.find((o) => o.value === value)?.label ?? value;
}

export const categoryLabel = (v: JobCategory) => labelOf(CATEGORIES, v);
export const experienceLabel = (v: ExperienceLevel) =>
  labelOf(EXPERIENCE_LEVELS, v);
export const jobTypeLabel = (v: JobType) => labelOf(JOB_TYPES, v);
export const workModeLabel = (v: WorkMode) => labelOf(WORK_MODES, v);

export function isOneOf<T extends string>(
  options: { value: T }[],
  value: unknown,
): value is T {
  return options.some((o) => o.value === value);
}
