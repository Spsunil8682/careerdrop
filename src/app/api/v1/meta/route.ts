import { handleApi } from "@/lib/api-handler";
import { EMPLOYMENT_TYPES, SALARY_PERIODS, WORK_MODES } from "@/config/options";
import * as catalog from "@/repositories/catalog.repository";

/** GET /api/v1/meta: the valid category and source slugs and enum values, so a client never has to guess. */
export function GET(request: Request) {
  return handleApi(request, { scope: "jobs:read" }, async () => {
    const [categories, sources] = await Promise.all([catalog.listCategories(true), catalog.listSources(true)]);
    return {
      status: 200,
      body: {
        categories: categories.map((c) => ({ slug: c.slug, name: c.name })),
        sources: sources.map((s) => ({ slug: s.slug, name: s.name })),
        workModes: WORK_MODES,
        employmentTypes: EMPLOYMENT_TYPES,
        salaryPeriods: SALARY_PERIODS,
      },
    };
  });
}
