import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ProsePage } from "@/components/ui/prose-page";
import { buildMetadata } from "@/lib/seo";
import { getContactEmail } from "@/services/public-jobs";

export const metadata: Metadata = buildMetadata({ title: "Contact Us", description: "Get in touch with the CareerDrop team about job listings, corrections, removal requests or feedback.", path: "/contact" });

async function Email() {
  const email = await getContactEmail();
  if (!email) return <p>Please use the <Link href="/report-job">report form</Link> for anything related to a specific job.</p>;
  return <p>Email us at <a href={`mailto:${email}`}>{email}</a>. We usually reply within a few working days.</p>;
}

export default function ContactPage() {
  return (
    <ProsePage title="Contact us" path="/contact" description="Questions, corrections or removal requests? We'd like to hear from you.">
      <h2>General enquiries</h2>
      <Suspense fallback={<p>&nbsp;</p>}><Email /></Suspense>
      <h2>About a specific job</h2>
      <p>To report an expired, incorrect or suspicious listing, use the <Link href="/report-job">Report a Job</Link> form. That reaches the right person fastest.</p>
      <h2>Employers and recruiters</h2>
      <p>If you want a listing corrected or removed, send us the link to the job and we will act on it promptly. CareerDrop does not handle applications. Candidates apply through your own channels.</p>
    </ProsePage>
  );
}
