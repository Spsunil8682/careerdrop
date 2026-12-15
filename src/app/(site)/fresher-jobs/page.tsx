import type { Metadata } from "next";
import { ListingPage } from "@/features/jobs/components/listing-page";
import { buildMetadata } from "@/lib/seo";

export const metadata: Metadata = buildMetadata({
  title: "Fresher Jobs",
  description: "Entry-level tech jobs for freshers and recent graduates: 0 years of experience, with direct application links.",
  path: "/fresher-jobs",
});

export default function Page({ searchParams }: PageProps<"/fresher-jobs">) {
  return (
    <ListingPage
      title="Fresher Jobs"
      description="Entry-level tech jobs for freshers and recent graduates: 0 years of experience, with direct application links."
      crumbs={[{ name: "Fresher Jobs", href: "/fresher-jobs" }]}
      searchParams={searchParams}
      basePath="/fresher-jobs"
      preset={{ scope: "fresher" }}
      lockedKeys={["experience"]}
      emptyHint="No fresher jobs are open right now. Check back soon, or browse all jobs."
    />
  );
}
