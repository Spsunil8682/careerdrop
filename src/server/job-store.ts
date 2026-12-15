import "server-only";

import { randomUUID } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import { connection } from "next/server";

import { seedJobs } from "@/data/seed-jobs";
import { slugify } from "@/lib/utils";
import type { Job, JobInput } from "@/types/job";

/**
 * Job persistence. This is the only module that knows where jobs live.
 *
 * Today it is a JSON file (data/jobs.json), created from the seed data on first
 * read. To move to a database or an external API, reimplement the exported
 * functions below with the same signatures; pages and server actions don't change.
 */

const DATA_FILE = path.join(process.cwd(), "data", "jobs.json");

async function readAll(): Promise<Job[]> {
  // Job data changes daily, so always read at request time rather than prerendering.
  await connection();
  try {
    return JSON.parse(await fs.readFile(DATA_FILE, "utf8")) as Job[];
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    await writeAll(seedJobs);
    return seedJobs;
  }
}

async function writeAll(jobs: Job[]): Promise<void> {
  await fs.mkdir(path.dirname(DATA_FILE), { recursive: true });
  // Write to a temp file and rename so a crash can't leave a half-written file.
  const tmp = `${DATA_FILE}.${randomUUID()}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(jobs, null, 2), "utf8");
  await fs.rename(tmp, DATA_FILE);
}

// Serialise writes so two admin actions can't overwrite each other's changes.
let writeQueue: Promise<unknown> = Promise.resolve();

function mutate<T>(fn: (jobs: Job[]) => { jobs: Job[]; result: T }): Promise<T> {
  const run = writeQueue.then(async () => {
    const { jobs, result } = fn(await readAll());
    await writeAll(jobs);
    return result;
  });
  writeQueue = run.catch(() => undefined);
  return run;
}

/* ---------- Public reads (published jobs only) ---------- */

export async function getPublishedJobs(): Promise<Job[]> {
  return (await readAll()).filter((job) => job.status === "published");
}

export async function getPublishedJobBySlug(slug: string): Promise<Job | null> {
  return (await getPublishedJobs()).find((job) => job.slug === slug) ?? null;
}

/* ---------- Admin reads and writes ---------- */

export async function getAllJobs(): Promise<Job[]> {
  return readAll();
}

export async function getJobById(id: string): Promise<Job | null> {
  return (await readAll()).find((job) => job.id === id) ?? null;
}

export function createJob(input: JobInput): Promise<Job> {
  return mutate((jobs) => {
    const id = randomUUID();
    const now = new Date().toISOString();
    const job: Job = {
      ...input,
      id,
      slug: `${slugify(`${input.title} ${input.company.name}`)}-${id.slice(0, 6)}`,
      postedAt: now,
      updatedAt: now,
    };
    return { jobs: [job, ...jobs], result: job };
  });
}

/** Returns null when the job no longer exists. The slug is kept so shared links stay valid. */
export function updateJob(id: string, patch: Partial<JobInput>): Promise<Job | null> {
  return mutate((jobs) => {
    let updated: Job | null = null;
    const next = jobs.map((job) => {
      if (job.id !== id) return job;
      updated = { ...job, ...patch, updatedAt: new Date().toISOString() };
      return updated;
    });
    return { jobs: next, result: updated };
  });
}

export function deleteJob(id: string): Promise<boolean> {
  return mutate((jobs) => {
    const next = jobs.filter((job) => job.id !== id);
    return { jobs: next, result: next.length !== jobs.length };
  });
}
