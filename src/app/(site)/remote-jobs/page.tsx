import type { Metadata } from "next";
import { ListingPage } from "@/features/jobs/components/listing-page";
import { buildMetadata } from "@/lib/seo";

export const metadata: Metadata = buildMetadata({
  title: "Remote Tech Jobs",
  description: "Work-from-anywhere developer, data and DevOps jobs, updated daily with direct application links.",
  path: "/remote-jobs",
});

export default function Page({ searchParams }: PageProps<"/remote-jobs">) {
  return (
    <ListingPage
      title="Remote Tech Jobs"
      description="Work-from-anywhere developer, data and DevOps jobs, updated daily with direct application links."
      crumbs={[{ name: "Remote Tech Jobs", href: "/remote-jobs" }]}
      searchParams={searchParams}
      basePath="/remote-jobs"
      preset={{ workMode: ["REMOTE"] }}
      lockedKeys={["workMode"]}
      emptyHint="No remote jobs are open right now. Check back soon, or browse all jobs."
    />
  );
}
