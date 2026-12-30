import { WORK_MODE_LABELS } from "@/config/options";
import type { PublicJob } from "./job-dto";

export interface SocialPosts {
  linkedin: string;
  whatsapp: string;
  telegram: string;
  x: string;
}

type SocialJob = Pick<PublicJob, "title" | "company" | "experienceText" | "location" | "city" | "workMode" | "skills" | "salaryText" | "category">;

const hashtag = (text: string) => `#${text.replace(/[^a-zA-Z0-9]+/g, "")}`;

function facts(job: SocialJob) {
  const place = job.workMode === "REMOTE" ? "Remote" : job.location ?? job.city ?? WORK_MODE_LABELS[job.workMode];
  return {
    place: job.workMode === "REMOTE" && (job.location ?? job.city) ? `Remote (${job.location ?? job.city})` : place,
    experience: job.experienceText,
    salary: job.salaryText,
    skills: job.skills.slice(0, 6).map((s) => s.name),
  };
}

/** Joins lines, dropping `null` (a fact we don't know). `""` is kept as a blank line. */
const lines = (...items: (string | null)[]) => items.filter((l): l is string => l !== null).join("\n");

/**
 * The public join link for the Telegram channel: the admin's Community setting, else the channel
 * handle used for auto-posting (`@name` becomes `https://t.me/name`). Private numeric ids have no link.
 */
export function telegramJoinUrl(setting: string | null | undefined, chatId: string | null | undefined): string | null {
  if (setting) return setting;
  const handle = chatId?.match(/^@([A-Za-z0-9_]{5,})$/)?.[1];
  return handle ? `https://t.me/${handle}` : null;
}

/** Ready-to-copy announcement text. Only states what is known; missing facts are left out. */
export function buildSocialPosts(job: SocialJob, url: string, telegramUrl?: string | null): SocialPosts {
  const f = facts(job);
  const skills = f.skills.join(", ");
  const tags = ["#hiring", "#jobs", "#techjobs", job.category ? hashtag(job.category.name) : null, ...f.skills.slice(0, 3).map(hashtag)]
    .filter(Boolean)
    .join(" ");

  return {
    x: (() => {
      const suffix = `\nApply: ${url}\n#Hiring #TechJobs`;
      const intro = `We're hiring: ${job.title} at ${job.company.name}\n📍 ${f.place}`;
      const available = Math.max(0, 279 - suffix.length);
      const clippedIntro = intro.length > available ? `${intro.slice(0, Math.max(0, available - 1)).trimEnd()}…` : intro;
      return `${clippedIntro}${suffix}`;
    })(),
    linkedin: lines(
      `${job.company.name} is hiring: ${job.title}`,
      "",
      `📍 Location: ${f.place}`,
      f.experience ? `💼 Experience: ${f.experience}` : null,
      f.salary ? `💰 Salary: ${f.salary}` : null,
      skills ? `🛠 Key skills: ${skills}` : null,
      "",
      `Full details and how to apply: ${url}`,
      telegramUrl ? `Get instant job alerts on Telegram: ${telegramUrl}` : null,
      "",
      tags,
    ),
    whatsapp: lines(
      `*${job.title}*`,
      `🏢 ${job.company.name}`,
      `📍 ${f.place}`,
      f.experience ? `💼 ${f.experience}` : null,
      f.salary ? `💰 ${f.salary}` : null,
      skills ? `🛠 ${skills}` : null,
      "",
      `Apply / details: ${url}`,
    ),
    telegram: lines(
      `${job.title} at ${job.company.name}`,
      "",
      `Location: ${f.place}`,
      f.experience ? `Experience: ${f.experience}` : null,
      f.salary ? `Salary: ${f.salary}` : null,
      skills ? `Skills: ${skills}` : null,
      "",
      url,
    ),
  };
}

/** Escapes the three characters Telegram's HTML parse mode treats as markup. */
export const escapeTelegramHtml = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/**
 * The message posted to the Telegram channel when a job is published. Uses only what the job page
 * already shows publicly (never recruiter email or phone) and ends with the CareerDrop link.
 */
export function buildTelegramChannelPost(job: SocialJob, url: string): string {
  const f = facts(job);
  const e = escapeTelegramHtml;
  return lines(
    `<b>${e(job.title)}</b>`,
    `🏢 ${e(job.company.name)}`,
    `📍 ${e(f.place)}`,
    f.experience ? `💼 ${e(f.experience)}` : null,
    f.salary ? `💰 ${e(f.salary)}` : null,
    f.skills.length ? `🛠 ${e(f.skills.join(", "))}` : null,
    "",
    `👉 <a href="${e(url)}">View details and apply</a>`,
  );
}
