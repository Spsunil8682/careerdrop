import type { Metadata } from "next";
import Link from "next/link";
import { ProsePage } from "@/components/ui/prose-page";
import { buildMetadata } from "@/lib/seo";

export const metadata: Metadata = buildMetadata({ title: "Disclaimer", description: "CareerDrop aggregates job listings and is not the hiring company. Read how we source, attribute and verify listings.", path: "/disclaimer" });

export default function DisclaimerPage() {
  return (
    <ProsePage title="Disclaimer" path="/disclaimer" updated="15 December 2026" description="CareerDrop aggregates job opportunities. We are not the hiring company.">
      <h2>We are an aggregator</h2>
      <p>CareerDrop collects job opportunities from other platforms (such as LinkedIn, Naukri and Indeed), company career pages and public recruiter posts. We do not employ, recruit or interview anyone, and we are not a party to any hiring process.</p>
      <h2>Sources and attribution</h2>
      <p>Each listing names its original source and links to it where permitted. Trademarks and logos belong to their owners; their use here identifies the employer and does not imply endorsement of CareerDrop by them or the reverse.</p>
      <h2>Accuracy</h2>
      <p>Details such as salary, location, experience and deadlines come from the source and may be incomplete or out of date. When a detail isn&apos;t published we leave it blank rather than guess. Always confirm on the original posting.</p>
      <h2>Recruiter contact details</h2>
      <p>Emails and phone numbers appear only when the recruiter or employer shared them publicly for receiving applications. WhatsApp buttons appear only when the recruiter has authorised applications through WhatsApp.</p>
      <h2>Stay safe</h2>
      <p>Legitimate employers don&apos;t ask for payment to apply. If something looks wrong, <Link href="/report-job">report the job</Link>.</p>
    </ProsePage>
  );
}
