import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Container } from "@/components/ui/container";
import { JobsViewFallback } from "@/features/jobs/components/jobs-view";
import { ListingPage } from "@/features/jobs/components/listing-page";
import { DEFAULT_CATEGORIES, SPECIAL_CATEGORY_ROUTES } from "@/config/options";
import { buildMetadata } from "@/lib/seo";
import { slugify } from "@/lib/text";
import { getCategory } from "@/services/public-jobs";

export function generateStaticParams() {
  return DEFAULT_CATEGORIES.map((name) => ({ slug: slugify(name) })).filter((p) => !(p.slug in SPECIAL_CATEGORY_ROUTES));
}

export async function generateMetadata({ params }: PageProps<"/jobs/category/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const category = await getCategory(slug);
  if (!category) return { title: "Category not found", robots: { index: false } };
  return buildMetadata({
    title: category.seoTitle ?? `${category.name} Jobs`,
    description: category.seoDescription ?? category.description ?? `Browse the latest ${category.name} jobs with direct application links, updated daily on CareerDrop.`,
    path: `/jobs/category/${category.slug}`,
  });
}

async function CategoryContent({ params, searchParams }: PageProps<"/jobs/category/[slug]">) {
  const { slug } = await params;
  const category = await getCategory(slug);
  if (!category) notFound();
  return (
    <ListingPage
      title={`${category.name} Jobs`}
      description={category.intro ?? category.description ?? `The latest ${category.name} openings, collected from multiple platforms. Apply on the original posting.`}
      crumbs={[{ name: "Jobs", href: "/jobs" }, { name: category.name, href: `/jobs/category/${category.slug}` }]}
      searchParams={searchParams}
      basePath={`/jobs/category/${category.slug}`}
      preset={{ category: [category.slug] }}
      lockedKeys={["category"]}
      emptyHint={`No ${category.name} jobs are open right now. Check back soon, or browse all jobs.`}
    />
  );
}

export default function CategoryPage(props: PageProps<"/jobs/category/[slug]">) {
  return <Suspense fallback={<Container className="py-8 sm:py-10"><JobsViewFallback /></Container>}><CategoryContent {...props} /></Suspense>;
}
