import { EMPLOYMENT_TYPES, SALARY_PERIODS, WORK_MODES } from "@/config/options";
import * as catalog from "@/repositories/catalog.repository";

export async function publisherMeta() {
  const [categories, sources] = await Promise.all([catalog.listCategories(true), catalog.listSources(true)]);
  return {
    categories: categories.map((c) => ({ slug: c.slug, name: c.name })),
    sources: sources.map((s) => ({ slug: s.slug, name: s.name })),
    workModes: WORK_MODES,
    employmentTypes: EMPLOYMENT_TYPES,
    salaryPeriods: SALARY_PERIODS,
  };
}
