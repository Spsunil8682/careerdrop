import type { JobStatus, WorkMode } from "@/config/options";
import { computeFingerprint, locationKey } from "@/lib/job-fields";
import { companyKey, jaccard, slugify, titleTokens } from "@/lib/text";
import { normalizeUrlKey } from "@/lib/url";
import { db } from "@/lib/db";
import * as jobs from "@/repositories/job.repository";

export type DuplicateReason = "SAME_SOURCE_URL" | "SAME_COMPANY_TITLE_LOCATION" | "SIMILAR_TITLE";

export interface DuplicateMatch {
  id: string;
  slug: string;
  title: string;
  company: string;
  status: JobStatus;
  /** "exact" blocks creation; "possible" needs the admin to confirm it is a different job. */
  level: "exact" | "possible";
  reasons: DuplicateReason[];
}

export interface DuplicateQuery {
  title: string;
  companyName: string;
  city?: string | null;
  workMode: WorkMode;
  sourceUrl?: string | null;
  /** Ignore this job (when editing). */
  excludeId?: string;
}

/** Title similarity at or above this, at the same company and place, counts as a possible duplicate. */
export const SIMILAR_TITLE_THRESHOLD = 0.8;
const LOOKBACK_DAYS = 90;

export async function findDuplicates(q: DuplicateQuery, now = new Date()): Promise<DuplicateMatch[]> {
  const citySlug = q.city ? slugify(q.city, 60) || null : null;
  const fingerprint = computeFingerprint({ companyName: q.companyName, title: q.title, citySlug, workMode: q.workMode });
  const sourceUrlKey = normalizeUrlKey(q.sourceUrl);
  const company = await db.company.findUnique({ where: { nameKey: companyKeyOf(q.companyName) }, select: { id: true } });

  const candidates = await jobs.findDuplicateCandidates({
    sourceUrlKey,
    fingerprint,
    companyId: company?.id ?? "no-such-company",
    excludeId: q.excludeId,
    since: new Date(now.getTime() - LOOKBACK_DAYS * 86_400_000),
  });

  const myTokens = titleTokens(q.title);
  const myLocation = locationKey({ citySlug, workMode: q.workMode });
  const matches: DuplicateMatch[] = [];

  for (const c of candidates) {
    const reasons: DuplicateReason[] = [];
    if (sourceUrlKey && c.sourceUrlKey === sourceUrlKey) reasons.push("SAME_SOURCE_URL");
    if (c.fingerprint === fingerprint) reasons.push("SAME_COMPANY_TITLE_LOCATION");
    if (
      reasons.length === 0 &&
      company &&
      locationKey(c) === myLocation &&
      jaccard(titleTokens(c.title), myTokens) >= SIMILAR_TITLE_THRESHOLD
    ) {
      reasons.push("SIMILAR_TITLE");
    }
    if (reasons.length === 0) continue;
    matches.push({
      id: c.id,
      slug: c.slug,
      title: c.title,
      company: c.company.name,
      status: c.status,
      level: reasons.includes("SIMILAR_TITLE") ? "possible" : "exact",
      reasons,
    });
  }
  return matches.sort((a, b) => Number(b.level === "exact") - Number(a.level === "exact"));
}

const companyKeyOf = (name: string) => companyKey(name) || name.toLowerCase().replace(/[^a-z0-9]/g, "");
