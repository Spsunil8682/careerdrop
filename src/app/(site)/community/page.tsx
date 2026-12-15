import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { CommunityButtons, hasCommunity } from "@/features/community/components/community-buttons";
import { buttonVariants } from "@/components/ui/button";
import { ProsePage } from "@/components/ui/prose-page";
import { COMMUNITY_CTA } from "@/config/site";
import { buildMetadata } from "@/lib/seo";

export const metadata: Metadata = buildMetadata({ title: "Join Our Community", description: "Get instant job alerts on WhatsApp and Telegram. Join the CareerDrop community and never miss your next opportunity.", path: "/community" });

async function Channels() {
  if (!(await hasCommunity())) {
    return (
      <>
        <p>Our community channels aren&apos;t open yet. In the meantime, new jobs appear on the site every day.</p>
        <Link href="/jobs" className={buttonVariants()}>Browse latest jobs</Link>
      </>
    );
  }
  return <CommunityButtons placement="other" size="lg" />;
}

export default function CommunityPage() {
  return (
    <ProsePage title="Join our community" path="/community" description={COMMUNITY_CTA}>
      <p>Every job on CareerDrop is free to view and apply to, with or without joining. The channels simply tell you the moment something new is posted.</p>
      <Suspense fallback={<div className="h-12" />}><Channels /></Suspense>
    </ProsePage>
  );
}
