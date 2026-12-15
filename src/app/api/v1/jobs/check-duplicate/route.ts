import { handleApi } from "@/lib/api-handler";
import * as jobs from "@/services/job.service";
import { apiDuplicateCheckSchema } from "@/validators/api";

/** POST /api/v1/jobs/check-duplicate: ask before creating. Nothing is saved. */
export function POST(request: Request) {
  return handleApi(request, { scope: "jobs:read" }, async ({ body }) => {
    const q = apiDuplicateCheckSchema.parse(body);
    const matches = await jobs.checkDuplicate({ title: q.title, workMode: q.workMode, company: q.company, city: q.city, sourceUrl: q.sourceUrl });
    return {
      status: 200,
      body: {
        isDuplicate: matches.some((m) => m.level === "exact"),
        hasPossibleDuplicates: matches.some((m) => m.level === "possible"),
        matches: matches.map((m) => ({ id: m.id, slug: m.slug, title: m.title, company: m.company, status: m.status, level: m.level, reasons: m.reasons })),
      },
    };
  });
}
