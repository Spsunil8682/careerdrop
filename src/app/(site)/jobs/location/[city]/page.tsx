import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Container } from "@/components/ui/container";
import { JobsViewFallback } from "@/features/jobs/components/jobs-view";
import { ListingPage } from "@/features/jobs/components/listing-page";
import { buildMetadata } from "@/lib/seo";
import { getCityName, getTopCities } from "@/services/public-jobs";

/** At least one param is required with Cache Components; the rest render on first visit. */
export async function generateStaticParams() {
  try {
    const cities = await getTopCities(10);
    if (cities.length) return cities.map((c) => ({ city: c.slug }));
  } catch {
    // Database not reachable at build time: fall back to the sample below.
  }
  return [{ city: "bengaluru" }];
}

export async function generateMetadata({ params }: PageProps<"/jobs/location/[city]">): Promise<Metadata> {
  const { city } = await params;
  const found = await getCityName(city);
  if (!found) return { title: "Location not found", robots: { index: false } };
  return buildMetadata({
    title: `Tech Jobs in ${found.name}`,
    description: `Latest developer, data and DevOps jobs in ${found.name}, collected from multiple platforms with direct application links.`,
    path: `/jobs/location/${found.slug}`,
  });
}

async function LocationContent({ params, searchParams }: PageProps<"/jobs/location/[city]">) {
  const { city } = await params;
  const found = await getCityName(city);
  if (!found) notFound();
  return (
    <ListingPage
      title={`Tech Jobs in ${found.name}`}
      description={`The latest openings in ${found.name}. Apply on the original posting.`}
      crumbs={[{ name: "Jobs", href: "/jobs" }, { name: found.name, href: `/jobs/location/${found.slug}` }]}
      searchParams={searchParams}
      basePath={`/jobs/location/${found.slug}`}
      preset={{ city: found.slug }}
      lockedKeys={["city"]}
    />
  );
}

export default function LocationPage(props: PageProps<"/jobs/location/[city]">) {
  return <Suspense fallback={<Container className="py-8 sm:py-10"><JobsViewFallback /></Container>}><LocationContent {...props} /></Suspense>;
}
