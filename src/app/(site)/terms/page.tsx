import type { Metadata } from "next";
import Link from "next/link";
import { ProsePage } from "@/components/ui/prose-page";
import { buildMetadata } from "@/lib/seo";

export const metadata: Metadata = buildMetadata({ title: "Terms and Conditions", description: "The terms for using CareerDrop, a job aggregator that links to third-party job postings.", path: "/terms" });

export default function TermsPage() {
  return (
    <ProsePage title="Terms and Conditions" path="/terms" updated="15 December 2026">
      <p>By using CareerDrop you agree to these terms. If you don&apos;t agree, please don&apos;t use the site.</p>
      <h2>1. What CareerDrop is</h2>
      <p>CareerDrop is a job aggregator. We collect job opportunities from third-party platforms, company career pages and public recruiter posts, and link to the original application channel. <strong>We are not the employer or recruiter, and we don&apos;t take part in hiring decisions.</strong></p>
      <h2>2. No guarantees</h2>
      <p>Listings are provided &quot;as is&quot;. We try to keep them accurate and current, but jobs can change, fill or close at any time, and we cannot guarantee that any listing is genuine, available or will lead to an offer. Please check every detail with the employer.</p>
      <h2>3. Your responsibility</h2>
      <ul>
        <li>Verify an employer before sharing personal or financial information.</li>
        <li>Never pay money to apply for a job or to be &quot;shortlisted&quot;. Report any listing that asks you to.</li>
        <li>Any dealings you have with an employer or recruiter are solely between you and them.</li>
      </ul>
      <h2>4. Acceptable use</h2>
      <p>Don&apos;t scrape the site at a rate that harms it, attempt to break its security, or use it to send spam or harass recruiters. We may block access that does.</p>
      <h2>5. Content and sources</h2>
      <p>Job titles, descriptions and company names belong to their respective owners and are shown to help you find and apply for the role, with the source credited. If you own a listing and want it changed or removed, <Link href="/contact">contact us</Link>.</p>
      <h2>6. Limitation of liability</h2>
      <p>To the fullest extent permitted by law, CareerDrop is not liable for losses arising from your use of the site or from your dealings with any employer, recruiter or third-party site.</p>
      <h2>7. Changes</h2>
      <p>We may update these terms. The date at the bottom shows the latest version.</p>
      <p>See also our <Link href="/privacy-policy">Privacy Policy</Link> and <Link href="/disclaimer">Disclaimer</Link>.</p>
    </ProsePage>
  );
}
