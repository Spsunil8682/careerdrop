import { beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import * as repo from "@/repositories/job.repository";
import * as svc from "@/services/job.service";
import { EMPTY_FILTERS, parseJobFilters, type JobFilters } from "@/validators/filters";
import { admin, payload, resetDatabase } from "../helpers/db";

const ctx = { actor: admin };
const day = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString();
const q = (f: Partial<JobFilters> = {}, scope?: "fresher" | "internship") => repo.listPublic({ ...EMPTY_FILTERS, ...f, scope }, new Date());
const titles = async (f: Partial<JobFilters> = {}, scope?: "fresher" | "internship") => (await q(f, scope)).items.map((j) => j.title);

beforeAll(async () => {
  await resetDatabase();
  const make = (title: string, o: Record<string, unknown>, publish = true) =>
    svc.createJob(payload({ title, sourceUrl: undefined, ...o }), ctx, { publish });

  await make("React Developer", { company: { name: "Lumen Labs" }, categorySlug: "react-js-and-next-js", skills: ["React", "TypeScript"], experienceMin: 2, experienceMax: 4, salaryMin: 1_000_000, salaryMax: 1_600_000, originalPostedAt: day(0.5) });
  await make("Node.js Engineer", { company: { name: "Kite Payments" }, categorySlug: "node-js", skills: ["Node.js", "PostgreSQL"], city: "Pune", location: "Pune, India", experienceMin: 4, experienceMax: 7, salaryMin: 2_400_000, salaryMax: 3_000_000, workMode: "ONSITE", sourceSlug: "naukri", originalPostedAt: day(2) });
  await make("Remote Python Developer", { company: { name: "Brightdesk" }, categorySlug: "python", skills: ["Python", "Django"], city: undefined, location: "India", workMode: "REMOTE", experienceMin: 1, experienceMax: 3, salaryMin: undefined, salaryMax: undefined, salaryCurrency: undefined, salaryPeriod: undefined, originalPostedAt: day(10) });
  await make("Graduate Trainee", { company: { name: "Quanta Works" }, categorySlug: "fresher-jobs", skills: ["Java"], experienceMin: 0, experienceMax: 0, salaryMin: 400_000, salaryMax: 600_000, originalPostedAt: day(3) });
  await make("Frontend Intern", { company: { name: "Pixelroot" }, categorySlug: "internships", employmentType: "INTERNSHIP", skills: ["React", "CSS"], experienceMin: undefined, experienceMax: undefined, salaryMin: undefined, salaryMax: undefined, salaryCurrency: undefined, salaryPeriod: undefined, originalPostedAt: day(0.9) });
  await make("Junior QA Analyst", { company: { name: "Fincrest" }, categorySlug: "qa-and-sdet", skills: ["Selenium"], experienceMin: 0, experienceMax: 1, salaryMin: 500_000, salaryMax: 700_000, originalPostedAt: day(4) });
  await make("Hidden Draft", { company: { name: "Draft Co" }, originalPostedAt: day(1) }, false);
  const expired = await make("Expired Role", { company: { name: "Old Co" }, originalPostedAt: day(1) });
  await svc.expireJob(expired.id, ctx);
  const pastDeadline = await make("Past Deadline", { company: { name: "Late Co" }, expiresAt: new Date(Date.now() + 86_400_000).toISOString(), originalPostedAt: day(1) });
  await db.job.update({ where: { id: pastDeadline.id }, data: { expiresAt: new Date(Date.now() - 1000) } });
});

describe("public listing", () => {
  it("shows only live jobs, newest first", async () => {
    expect(await titles()).toEqual(["React Developer", "Frontend Intern", "Node.js Engineer", "Graduate Trainee", "Junior QA Analyst", "Remote Python Developer"]);
  });

  it("searches title, company, location and skills, requiring every word", async () => {
    expect(await titles({ q: "kite" })).toEqual(["Node.js Engineer"]);
    expect(await titles({ q: "pune" })).toEqual(["Node.js Engineer"]);
    expect(await titles({ q: "django" })).toEqual(["Remote Python Developer"]);
    expect(await titles({ q: "REACT lumen" })).toEqual(["React Developer"]);
    expect(await titles({ q: "react pune" })).toEqual([]);
    expect(await titles({ q: "nonexistentterm" })).toEqual([]);
  });

  it("treats search input as data, not as SQL or wildcards", async () => {
    expect(await titles({ q: "'; DROP TABLE \"Job\"; --" })).toEqual([]);
    expect(await titles({ q: "100%" })).toEqual([]);
    expect(await db.job.count()).toBeGreaterThan(0);
  });

  it("filters by category, city, source, work mode and employment type", async () => {
    expect(await titles({ category: ["node-js", "python"] })).toEqual(["Node.js Engineer", "Remote Python Developer"]);
    expect(await titles({ city: "pune" })).toEqual(["Node.js Engineer"]);
    expect(await titles({ source: ["naukri"] })).toEqual(["Node.js Engineer"]);
    expect(await titles({ workMode: ["REMOTE"] })).toEqual(["Remote Python Developer"]);
    expect(await titles({ employmentType: ["INTERNSHIP"] })).toEqual(["Frontend Intern"]);
  });

  it("requires every selected skill", async () => {
    expect(await titles({ skills: ["react"] })).toEqual(["React Developer", "Frontend Intern"]);
    expect(await titles({ skills: ["react", "typescript"] })).toEqual(["React Developer"]);
  });

  it("filters by experience range, ignoring jobs that don't state one", async () => {
    expect(await titles({ experience: ["fresher"] })).toEqual(["Graduate Trainee", "Junior QA Analyst"]);
    expect(await titles({ experience: ["2-5"] })).toEqual(["React Developer", "Node.js Engineer", "Remote Python Developer"]);
    expect(await titles({ experience: ["8+"] })).toEqual([]);
    expect(await titles({ experience: ["fresher", "5-8"] })).toEqual(["Node.js Engineer", "Graduate Trainee", "Junior QA Analyst"]);
  });

  it("filters by minimum salary using annual INR, skipping jobs without a salary", async () => {
    expect(await titles({ salaryLpa: 25 })).toEqual(["Node.js Engineer"]);
    expect(await titles({ salaryLpa: 10 })).toEqual(["React Developer", "Node.js Engineer"]);
  });

  it("filters by how recently the job was posted", async () => {
    expect(await titles({ postedWithin: 1 })).toEqual(["React Developer", "Frontend Intern"]);
    expect(await titles({ postedWithin: 7 })).toHaveLength(5);
    expect(await titles({ postedWithin: 30 })).toHaveLength(6);
  });

  it("scopes fresher and internship landing pages", async () => {
    expect(await titles({}, "fresher")).toEqual(["Graduate Trainee", "Junior QA Analyst"]);
    expect(await titles({}, "internship")).toEqual(["Frontend Intern"]);
  });

  it("combines filters and parses them from a URL", async () => {
    const f = parseJobFilters({ q: "engineer", workMode: "onsite", experience: "5-8", salary: "10" });
    expect(await titles(f)).toEqual(["Node.js Engineer"]);
  });

  it("paginates with accurate totals and clamps out-of-range pages", async () => {
    const page1 = await repo.listPublic({ ...EMPTY_FILTERS }, new Date(), 4);
    expect(page1).toMatchObject({ total: 6, totalPages: 2, page: 1 });
    expect(page1.items).toHaveLength(4);
    const page2 = await repo.listPublic({ ...EMPTY_FILTERS, page: 2 }, new Date(), 4);
    expect(page2.items).toHaveLength(2);
    expect(new Set([...page1.items, ...page2.items].map((j) => j.id)).size).toBe(6);
    expect((await repo.listPublic({ ...EMPTY_FILTERS, page: 99 }, new Date(), 4)).page).toBe(2);
  });
});

describe("other public reads", () => {
  it("serves live and expired jobs by slug, but never drafts", async () => {
    const live = await db.job.findFirstOrThrow({ where: { title: "React Developer" } });
    expect((await repo.findBySlug(live.slug))?.title).toBe("React Developer");
    expect((await repo.findBySlug((await db.job.findFirstOrThrow({ where: { title: "Expired Role" } })).slug))?.status).toBe("EXPIRED");
    expect(await repo.findBySlug((await db.job.findFirstOrThrow({ where: { title: "Hidden Draft" } })).slug)).toBeNull();
  });

  it("builds filter options from live jobs only", async () => {
    const o = await repo.filterOptions(new Date());
    expect(o.cities.map((c) => c.slug).sort()).toEqual(["bengaluru", "pune"]);
    expect(o.skills.find((s) => s.slug === "react")?.count).toBe(2);
    expect(o.sources.map((s) => s.slug)).toContain("naukri");
  });

  it("counts live jobs and finds related ones", async () => {
    expect(await repo.countLive(new Date())).toBe(6);
    const job = await db.job.findFirstOrThrow({ where: { title: "React Developer" } });
    const related = await repo.listRelated(job, 4, new Date());
    expect(related.every((j) => j.id !== job.id)).toBe(true);
  });
});
