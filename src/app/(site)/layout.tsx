import { Suspense } from "react";
import { AnalyticsControls } from "@/features/analytics/consent";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { JsonLd } from "@/components/seo/json-ld";
import { organizationJsonLd, websiteJsonLd } from "@/lib/seo";

/** Public site chrome. The admin area has its own layout, so it doesn't get the visitor header and footer. */
export default function SiteLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[100] focus:rounded-md focus:bg-background focus:px-3 focus:py-2 focus:shadow">
        Skip to content
      </a>
      <SiteHeader />
      <main id="main" className="flex-1">{children}</main>
      <Suspense fallback={null}><AnalyticsControls google={!!(process.env.GA4_MEASUREMENT_ID && process.env.GA4_API_SECRET)} /></Suspense>
      <SiteFooter />
      <JsonLd data={websiteJsonLd()} />
      <JsonLd data={organizationJsonLd()} />
    </>
  );
}
