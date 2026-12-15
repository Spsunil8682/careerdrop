import type { Metadata } from "next";
import Link from "next/link";
import { ProsePage } from "@/components/ui/prose-page";
import { buildMetadata } from "@/lib/seo";

export const metadata: Metadata = buildMetadata({ title: "Privacy Policy", description: "How CareerDrop handles data: no accounts, no resumes, and only anonymous usage statistics.", path: "/privacy-policy" });

export default function PrivacyPage() {
  return (
    <ProsePage title="Privacy Policy" path="/privacy-policy" updated="15 December 2026" description="We collect as little as we can. Here is exactly what we do and don't store.">
      <h2>What we don&apos;t collect</h2>
      <ul>
        <li>No accounts, passwords or sign-ups for job seekers.</li>
        <li>No resumes, CVs or application documents. You apply on the employer&apos;s or recruiter&apos;s own channel.</li>
        <li>No advertising or cross-site tracking cookies.</li>
      </ul>
      <h2>What we do record</h2>
      <ul>
        <li><strong>Anonymous usage counts:</strong> when a job page is viewed, an apply button is clicked or a community button is clicked, we store the job, the type of action, the time and, for views, the referring website&apos;s domain. We do not store your IP address, device identifiers or any profile of you.</li>
        <li><strong>Abuse protection:</strong> to rate-limit abuse, we briefly keep a salted one-way hash of your IP address that changes every day and cannot be reversed or used to follow you over time.</li>
        <li><strong>Reports:</strong> if you report a job, we store your reason and any details you type. An email address is stored only if you choose to provide one.</li>
        <li><strong>Theme preference:</strong> your light or dark choice is saved in your own browser.</li>
      </ul>
      <h2>Recruiter contact details</h2>
      <p>We publish recruiter emails and phone numbers only when they have been shared publicly by the recruiter or employer for the purpose of receiving applications. To request removal, <Link href="/contact">contact us</Link>.</p>
      <h2>Third-party sites</h2>
      <p>When you click Apply, join WhatsApp or join Telegram, you leave CareerDrop. Those services have their own privacy policies, and we are not responsible for them.</p>
      <h2>Your choices</h2>
      <p>Because we don&apos;t keep personal profiles, there is nothing to delete for most visitors. If you sent us a report with your email and want it removed, <Link href="/contact">contact us</Link>.</p>
    </ProsePage>
  );
}
