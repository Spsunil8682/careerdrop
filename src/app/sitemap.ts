import type { MetadataRoute } from "next";
import { SPECIAL_CATEGORY_ROUTES } from "@/config/options";
import { absoluteUrl } from "@/config/site";
import { getSitemapData } from "@/services/public-jobs";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const data = await getSitemapData();
  const fixed = ["/", "/jobs", "/remote-jobs", "/fresher-jobs", "/internships", "/community", "/interviews", "/about", "/contact", "/privacy-policy", "/terms", "/disclaimer", "/report-job"];
  return [
    ...fixed.map((path) => ({ url: absoluteUrl(path), changeFrequency: ["/", "/jobs", "/remote-jobs", "/fresher-jobs", "/internships"].includes(path) ? ("daily" as const) : ("monthly" as const), priority: path === "/" ? 1 : path === "/jobs" ? 0.9 : 0.5 })),
    ...data.categories.filter((s) => !(s in SPECIAL_CATEGORY_ROUTES)).map((slug) => ({ url: absoluteUrl(`/jobs/category/${slug}`), changeFrequency: "daily" as const, priority: 0.7 })),
    ...data.cities.map((slug) => ({ url: absoluteUrl(`/jobs/location/${slug}`), changeFrequency: "daily" as const, priority: 0.6 })),
    ...data.jobs.map((j) => ({ url: absoluteUrl(`/jobs/${j.slug}`), lastModified: j.updatedAt, changeFrequency: "weekly" as const, priority: 0.8 })),
  ];
}
