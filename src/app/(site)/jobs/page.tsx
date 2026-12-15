import type { Metadata } from "next";
import { ListingPage } from "@/features/jobs/components/listing-page";
import { buildMetadata } from "@/lib/seo";

export const metadata: Metadata = buildMetadata({
  title: "Explore Tech Jobs",
  description: "Browse the latest frontend, backend, full stack, data, DevOps and fresher tech jobs from LinkedIn, Naukri, Indeed and company career pages in one place.",
  path: "/jobs",
});

export default function JobsPage({ searchParams }: PageProps<"/jobs">) {
  return <ListingPage title="Explore Jobs" description="Fresh tech jobs gathered from multiple platforms. Filter by role, experience, location and skills, then apply on the original posting." crumbs={[{ name: "Jobs", href: "/jobs" }]} searchParams={searchParams} basePath="/jobs" />;
}
