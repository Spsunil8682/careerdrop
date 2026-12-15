import { Suspense } from "react";
import { Breadcrumbs, PageHeader, type Crumb } from "@/components/ui/page-header";
import { Container } from "@/components/ui/container";
import type { JobQuery } from "@/repositories/job.repository";
import type { JobFilters } from "@/validators/filters";
import { JobsView, JobsViewFallback } from "./jobs-view";

/** Page shell shared by /jobs and every landing page. The heading is static; only the list streams. */
export function ListingPage({ title, description, crumbs, searchParams, basePath, preset, lockedKeys, emptyHint, extra }: {
  title: string;
  description?: React.ReactNode;
  crumbs: Crumb[];
  searchParams: Promise<Record<string, string | string[] | undefined>>;
  basePath: string;
  preset?: Partial<JobQuery>;
  lockedKeys?: (keyof JobFilters)[];
  emptyHint?: string;
  extra?: React.ReactNode;
}) {
  return (
    <Container className="space-y-8 py-8 sm:py-10">
      <PageHeader title={title} description={description}><Breadcrumbs items={crumbs} /></PageHeader>
      <Suspense fallback={<JobsViewFallback />}>
        <JobsView searchParams={searchParams} basePath={basePath} preset={preset} lockedKeys={lockedKeys} emptyHint={emptyHint} />
      </Suspense>
      {extra}
    </Container>
  );
}
