import type { Metadata } from "next";
import Link from "next/link";
import { ProsePage } from "@/components/ui/prose-page";
import { buildMetadata } from "@/lib/seo";

export const metadata: Metadata = buildMetadata({ title: "About Us", description: "CareerDrop collects fresh tech jobs from LinkedIn, Naukri, Indeed, company career pages and recruiter posts so you can find them in one place.", path: "/about" });

export default function AboutPage() {
  return (
    <ProsePage title="About CareerDrop" path="/about" description="Fresh Jobs. Better Careers.">
      <p>Tech jobs are scattered across LinkedIn, Naukri, Indeed, company career pages and recruiter posts. CareerDrop brings the relevant ones together, so you spend your time applying instead of searching.</p>
      <h2>What we do</h2>
      <ul>
        <li>We collect and review job openings for developers, data, DevOps, QA, design and security professionals.</li>
        <li>We show the role, experience, location, skills and, when the employer shares it, the salary.</li>
        <li>We link you straight to the original application page or the recruiter&apos;s public contact details.</li>
      </ul>
      <h2>What we are not</h2>
      <p><strong>CareerDrop is a job aggregator. We are not the hiring company and not a recruitment agency.</strong> We don&apos;t screen candidates, take applications or charge job seekers. You apply directly with the employer or recruiter, on their platform. You don&apos;t need an account, and you never upload a resume to us.</p>
      <h2>Sources</h2>
      <p>Every listing names where it came from and links back to the original posting wherever that is permitted. If you are an employer and want a listing changed or removed, please <Link href="/contact">contact us</Link>.</p>
      <h2>Spot a problem?</h2>
      <p>Jobs can close or change after we list them. If something looks expired or suspicious, <Link href="/report-job">report it</Link> and we will review it.</p>
    </ProsePage>
  );
}
