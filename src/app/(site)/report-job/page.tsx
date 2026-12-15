import type { Metadata } from "next";
import { Suspense } from "react";
import { ReportForm } from "@/features/jobs/components/report-form";
import { Container } from "@/components/ui/container";
import { Breadcrumbs, PageHeader } from "@/components/ui/page-header";
import { absoluteUrl } from "@/config/site";
import { buildMetadata } from "@/lib/seo";

export const metadata: Metadata = buildMetadata({ title: "Report a Job", description: "Tell us about an expired, incorrect or suspicious job listing so we can review and remove it.", path: "/report-job" });

async function Form({ searchParams }: { searchParams: PageProps<"/report-job">["searchParams"] }) {
  const job = (await searchParams).job;
  const slug = typeof job === "string" && /^[a-z0-9-]{1,120}$/.test(job) ? job : "";
  return <ReportForm defaultRef={slug ? absoluteUrl(`/jobs/${slug}`) : ""} />;
}

export default function ReportJobPage({ searchParams }: PageProps<"/report-job">) {
  return (
    <Container className="max-w-2xl space-y-8 py-10">
      <PageHeader title="Report a job" description="Found a job that is expired, has wrong details, or looks like a scam? Let us know and we'll review it.">
        <Breadcrumbs items={[{ name: "Report a Job", href: "/report-job" }]} />
      </PageHeader>
      <Suspense fallback={<div className="h-96" />}><Form searchParams={searchParams} /></Suspense>
    </Container>
  );
}
