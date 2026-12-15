import type { Metadata } from "next";
import { ListingPage } from "@/features/jobs/components/listing-page";
import { buildMetadata } from "@/lib/seo";

export const metadata: Metadata = buildMetadata({
  title: "Tech Internships",
  description: "Internships in software development, data, design and more. Apply on the original posting.",
  path: "/internships",
});

export default function Page({ searchParams }: PageProps<"/internships">) {
  return (
    <ListingPage
      title="Tech Internships"
      description="Internships in software development, data, design and more. Apply on the original posting."
      crumbs={[{ name: "Tech Internships", href: "/internships" }]}
      searchParams={searchParams}
      basePath="/internships"
      preset={{ scope: "internship" }}
      lockedKeys={["employmentType"]}
      emptyHint="No internships are open right now. Check back soon, or browse all jobs."
    />
  );
}
