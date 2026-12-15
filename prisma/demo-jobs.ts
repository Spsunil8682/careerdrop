/**
 * Demo listings for local development. Every company, person, link and number is fictional
 * (example.com is reserved for documentation). Dates are relative to "now" so the site always
 * looks fresh. These jobs are flagged isDemo: they show a "Demo" badge and are kept out of
 * search engines and the sitemap.
 */
import type { JobPayload } from "../src/validators/job";
import { jobPayloadSchema } from "../src/validators/job";

type Method = NonNullable<JobPayload["applicationMethods"]>;

interface Demo {
  title: string;
  company: string;
  category: string;
  city: string | null;
  state?: string;
  workMode: "ONSITE" | "HYBRID" | "REMOTE";
  type?: "FULL_TIME" | "PART_TIME" | "CONTRACT" | "INTERNSHIP";
  exp: [number, number] | null;
  lpa?: [number, number];
  skills: string[];
  source: string;
  daysAgo: number;
  summary: string;
  featured?: boolean;
  publish?: boolean;
  linkedinId?: string;
  methods: Method;
  deadlineInDays?: number;
}

const link = (slug: string) => ({ type: "EXTERNAL_LINK" as const, url: `https://example.com/careers/${slug}` });
const email = (address: string, verified = true) => ({ type: "EMAIL" as const, email: address, publicContactVerified: verified });
const phone = (number: string, whatsapp = false) => ({ type: "PHONE" as const, phone: number, whatsappAuthorized: whatsapp, publicContactVerified: true });

const DEMOS: Demo[] = [
  { title: "Senior Frontend Engineer", company: "Lumen Labs", category: "frontend-development", city: "Bengaluru", state: "Karnataka", workMode: "HYBRID", exp: [4, 7], lpa: [28, 40], skills: ["React", "TypeScript", "Next.js", "Tailwind CSS"], source: "company-website", daysAgo: 0, featured: true, summary: "Own the customer dashboard end to end and keep Core Web Vitals green.", methods: [link("senior-frontend")] },
  { title: "Backend Engineer (Node.js)", company: "Kite Payments", category: "node-js", city: "Pune", state: "Maharashtra", workMode: "ONSITE", exp: [2, 4], lpa: [14, 22], skills: ["Node.js", "PostgreSQL", "Redis", "Kafka"], source: "linkedin", linkedinId: "4100000001", daysAgo: 0, featured: true, summary: "Build the settlement services that move merchant money accurately and on time.", methods: [{ type: "EXTERNAL_LINK", url: "https://www.linkedin.com/jobs/view/4100000001", label: "LinkedIn" }, email("careers@example.com")] },
  { title: "Full Stack Developer", company: "Brightdesk", category: "full-stack-development", city: null, workMode: "REMOTE", exp: [2, 4], lpa: [12, 18], skills: ["React", "Node.js", "GraphQL", "MongoDB"], source: "company-website", daysAgo: 1, featured: true, summary: "A product-minded generalist role in a ten-person team that ships every week.", methods: [link("full-stack")] },
  { title: "React Developer", company: "Tessera Health", category: "react-js-and-next-js", city: "Hyderabad", state: "Telangana", workMode: "HYBRID", exp: [0, 2], lpa: [6, 10], skills: ["React", "JavaScript", "Redux Toolkit"], source: "recruiter-post", daysAgo: 1, summary: "Work on the clinic-facing web app with a senior engineer as your mentor.", methods: [email("jobs@example.com"), phone("+91 90000 00012", true)] },
  { title: "Software Development Engineer II", company: "Northwind Cloud", category: "software-development-engineer", city: "Bengaluru", state: "Karnataka", workMode: "ONSITE", exp: [4, 6], lpa: [30, 45], skills: ["Go", "Kubernetes", "gRPC", "PostgreSQL"], source: "naukri", daysAgo: 1, featured: true, summary: "Build the control plane that provisions thousands of customer clusters.", methods: [{ type: "EXTERNAL_LINK", url: "https://www.naukri.com/job-listings-sde-northwind-demo-0001", label: "Naukri" }, link("sde-2")] },
  { title: "Angular Developer", company: "Fincrest Systems", category: "frontend-development", city: "Mumbai", state: "Maharashtra", workMode: "ONSITE", exp: [2, 4], lpa: [10, 16], skills: ["Angular", "TypeScript", "RxJS", "NgRx"], source: "naukri", daysAgo: 2, summary: "Maintain and extend a large Angular application used by loan officers every day.", methods: [{ type: "EXTERNAL_LINK", url: "https://www.naukri.com/job-listings-angular-fincrest-demo-0002", label: "Naukri" }] },
  { title: "Next.js Engineer", company: "Storyboard", category: "react-js-and-next-js", city: null, workMode: "REMOTE", exp: [2, 4], lpa: [18, 26], skills: ["Next.js", "React", "TypeScript", "Prisma"], source: "linkedin", linkedinId: "4100000003", daysAgo: 2, featured: true, summary: "Own the reader-facing site, where page speed and SEO drive writer revenue.", methods: [{ type: "EXTERNAL_LINK", url: "https://www.linkedin.com/jobs/view/4100000003", label: "LinkedIn" }] },
  { title: "Graduate Software Engineer", company: "Quanta Works", category: "fresher-jobs", city: "Chennai", state: "Tamil Nadu", workMode: "ONSITE", exp: [0, 0], lpa: [4, 6], skills: ["Java", "SQL", "Data Structures"], source: "company-website", daysAgo: 2, summary: "A graduate programme with twelve weeks of training before joining a client project.", methods: [link("graduate-2026")], deadlineInDays: 20 },
  { title: "Frontend Developer Intern", company: "Pixelroot Studio", category: "internships", city: "Jaipur", state: "Rajasthan", workMode: "ONSITE", type: "INTERNSHIP", exp: [0, 0], skills: ["HTML", "CSS", "JavaScript", "React"], source: "recruiter-post", daysAgo: 3, summary: "A six-month paid internship with a possible full-time offer.", methods: [phone("+91 90000 00014", true), email("intern@example.com")] },
  { title: "Python Backend Developer", company: "Agrimint", category: "python", city: "Gurugram", state: "Haryana", workMode: "HYBRID", exp: [2, 4], lpa: [15, 22], skills: ["Python", "Django", "PostgreSQL", "Celery"], source: "company-website", daysAgo: 3, summary: "Build the APIs behind a mobile app used by 300,000 farmers.", methods: [link("python-backend")] },
  { title: "DevOps Engineer", company: "Kite Payments", category: "devops-and-cloud", city: "Pune", state: "Maharashtra", workMode: "HYBRID", exp: [4, 6], lpa: [24, 34], skills: ["AWS", "Terraform", "Kubernetes", "GitHub Actions"], source: "linkedin", linkedinId: "4100000004", daysAgo: 4, summary: "Keep a PCI-compliant payments platform fast, observable and cheap to run.", methods: [{ type: "EXTERNAL_LINK", url: "https://www.linkedin.com/jobs/view/4100000004", label: "LinkedIn" }] },
  { title: "Java Developer", company: "Meridian Tech", category: "java", city: "Noida", state: "Uttar Pradesh", workMode: "ONSITE", exp: [2, 4], lpa: [9, 15], skills: ["Java", "Spring Boot", "MySQL", "Microservices"], source: "recruiter-post", daysAgo: 4, summary: "Work on shipment-tracking services that power live delivery updates.", methods: [email("recruitment@example.com"), phone("+91 90000 00015")] },
  { title: "React Native Developer", company: "Tessera Health", category: "mobile-development", city: "Hyderabad", state: "Telangana", workMode: "HYBRID", exp: [2, 4], lpa: [12, 20], skills: ["React Native", "TypeScript", "iOS", "Android"], source: "linkedin", linkedinId: "4100000005", daysAgo: 5, summary: "Build the patient app used to book appointments and view prescriptions.", methods: [{ type: "EXTERNAL_LINK", url: "https://www.linkedin.com/jobs/view/4100000005", label: "LinkedIn" }] },
  { title: "Machine Learning Engineer", company: "Lumen Labs", category: "ai-and-machine-learning", city: "Bengaluru", state: "Karnataka", workMode: "HYBRID", exp: [3, 6], lpa: [28, 42], skills: ["Python", "PyTorch", "MLOps", "SQL"], source: "company-website", daysAgo: 5, summary: "Ship forecasting models that thousands of merchants rely on every morning.", methods: [link("ml-engineer")] },
  { title: "Data Analyst", company: "Shopline Commerce", category: "data-analytics", city: "Ahmedabad", state: "Gujarat", workMode: "ONSITE", exp: [1, 3], lpa: [6, 10], skills: ["SQL", "Power BI", "Excel", "Python"], source: "naukri", daysAgo: 6, summary: "Turn order and inventory data into weekly decisions for the merchandising team.", methods: [{ type: "EXTERNAL_LINK", url: "https://www.naukri.com/job-listings-data-analyst-shopline-demo-0003", label: "Naukri" }] },
  { title: "QA Automation Engineer (SDET)", company: "Fincrest Systems", category: "qa-and-sdet", city: "Mumbai", state: "Maharashtra", workMode: "HYBRID", exp: [3, 5], lpa: [12, 18], skills: ["Selenium", "Playwright", "Java", "CI/CD"], source: "company-website", daysAgo: 7, summary: "Build the automation framework that gates every release.", methods: [link("sdet")] },
  { title: "Product Designer (UI/UX)", company: "Brightdesk", category: "ui-ux-design", city: null, workMode: "REMOTE", exp: [3, 6], lpa: [16, 26], skills: ["Figma", "Design Systems", "User Research"], source: "linkedin", linkedinId: "4100000006", daysAgo: 8, summary: "Shape how thousands of teachers and students use the product every day.", methods: [{ type: "EXTERNAL_LINK", url: "https://www.linkedin.com/jobs/view/4100000006", label: "LinkedIn" }] },
  { title: "Security Engineer", company: "Northwind Cloud", category: "cybersecurity", city: "Bengaluru", state: "Karnataka", workMode: "ONSITE", exp: [5, 8], lpa: [35, 50], skills: ["AppSec", "Threat Modeling", "Kubernetes", "Python"], source: "company-website", daysAgo: 9, summary: "Run the application security programme for a managed Kubernetes platform.", methods: [link("security-engineer")] },
  { title: "Data Engineer", company: "Agrimint", category: "data-engineering", city: "Gurugram", state: "Haryana", workMode: "HYBRID", exp: [3, 6], lpa: [20, 32], skills: ["Python", "Spark", "Airflow", "AWS"], source: "naukri", daysAgo: 10, summary: "Build the pipelines that feed credit scoring and crop advisory models.", methods: [{ type: "EXTERNAL_LINK", url: "https://www.naukri.com/job-listings-data-engineer-agrimint-demo-0004", label: "Naukri" }] },
  { title: "Frontend Engineer (Part-time)", company: "Pixelroot Studio", category: "frontend-development", city: null, workMode: "REMOTE", type: "PART_TIME", exp: [1, 3], skills: ["React", "Tailwind CSS", "Figma"], source: "recruiter-post", daysAgo: 12, summary: "Twenty hours a week building marketing sites and MVPs for agency clients.", methods: [email("work@example.com")] },
  { title: "Platform Engineer", company: "Meridian Tech", category: "devops-and-cloud", city: "Noida", state: "Uttar Pradesh", workMode: "ONSITE", exp: [3, 5], skills: ["AWS", "Docker", "Terraform"], source: "company-website", daysAgo: 0, publish: false, summary: "Draft: waiting for the recruiter to confirm the salary band.", methods: [email("platform-hiring@example.com", false)] },
];

export function demoJobs(now = new Date()): { payload: JobPayload; publish: boolean }[] {
  return DEMOS.map((d) => {
    const posted = new Date(now.getTime() - d.daysAgo * 86_400_000 - 3_600_000);
    return {
      publish: d.publish ?? true,
      payload: jobPayloadSchema.parse({
        title: d.title,
        company: { name: d.company },
        categorySlug: d.category,
        description:
          `Demo listing for development only. This job is not real.\n\n${d.summary} ${d.company} is a fictional company used to test CareerDrop.\n\n` +
          "You will work closely with product, design and engineering colleagues, take ownership of your area, and help raise the quality bar through code review and mentoring.",
        responsibilities: ["Design, build and ship features end to end", "Write clean, tested and maintainable code", "Collaborate with product and design on scope and trade-offs", "Take part in code reviews and share knowledge"],
        qualifications: [d.exp && d.exp[1] === 0 ? "Recent graduate or final-year student" : `${d.exp?.[0] ?? 2}+ years of relevant experience`, "Strong fundamentals and clear written communication", "Comfortable working in a fast-moving team"],
        skills: d.skills,
        experienceMin: d.exp?.[0],
        experienceMax: d.exp?.[1],
        ...(d.lpa ? { salaryMin: d.lpa[0] * 100_000, salaryMax: d.lpa[1] * 100_000, salaryCurrency: "INR", salaryPeriod: "YEAR" } : {}),
        location: d.city ? `${d.city}, ${d.state}, India` : "India",
        city: d.city,
        state: d.state,
        country: "IN",
        workMode: d.workMode,
        employmentType: d.type ?? "FULL_TIME",
        sourceSlug: d.source,
        sourceUrl: d.linkedinId ? `https://www.linkedin.com/jobs/view/${d.linkedinId}` : undefined,
        originalPostedAt: posted.toISOString(),
        expiresAt: d.deadlineInDays ? new Date(now.getTime() + d.deadlineInDays * 86_400_000).toISOString() : undefined,
        applicationMethods: d.methods,
        applicationInstructions: d.methods.some((m) => m.type === "EMAIL") ? "Mention the job title in the email subject and attach your latest resume." : undefined,
        isFeatured: d.featured ?? false,
      }),
    };
  });
}
