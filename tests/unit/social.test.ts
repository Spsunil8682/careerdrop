import { describe, expect, it } from "vitest";
import type { PublicJob } from "@/lib/job-dto";
import { buildSocialPosts, telegramJoinUrl } from "@/lib/social";

const job = {
  title: "Frontend Developer",
  company: { name: "Acme", slug: "acme", logoUrl: null, websiteUrl: null },
  category: { name: "Frontend Development", slug: "frontend-development" },
  experienceText: "2–5 years",
  location: "Bengaluru, Karnataka, India",
  city: "Bengaluru",
  workMode: "HYBRID",
  skills: [{ name: "React", slug: "react" }, { name: "TypeScript", slug: "typescript" }],
  salaryText: "₹12–18 LPA",
} as PublicJob;

describe("buildSocialPosts", () => {
  const url = "https://careerdrop.test/jobs/frontend-developer-acme";
  const posts = buildSocialPosts(job, url);

  it("includes the key facts and the job URL in every post", () => {
    for (const text of Object.values(posts)) {
      for (const fact of ["Frontend Developer", "Acme", "2–5 years", "Bengaluru", "React", url]) expect(text).toContain(fact);
    }
  });
  it("adds hashtags for LinkedIn and WhatsApp bold for WhatsApp", () => {
    expect(posts.linkedin).toContain("#hiring");
    expect(posts.linkedin).toContain("#React");
    expect(posts.whatsapp.startsWith("*Frontend Developer*")).toBe(true);
  });
  it("leaves out facts that are not known rather than inventing them", () => {
    const sparse = buildSocialPosts({ ...job, experienceText: null, salaryText: null, skills: [] }, url);
    for (const text of Object.values(sparse)) {
      expect(text).not.toMatch(/Experience|Salary|Skills|💼|💰|🛠/);
      expect(text).not.toContain("null");
      expect(text).not.toContain("undefined");
    }
  });
  it("describes remote jobs as remote", () => expect(buildSocialPosts({ ...job, workMode: "REMOTE", location: null, city: null }, url).telegram).toContain("Location: Remote"));

  it("adds the Telegram join link to the LinkedIn post only when one is known", () => {
    expect(posts.linkedin).not.toContain("Telegram");
    const withLink = buildSocialPosts(job, url, "https://t.me/example_channel");
    expect(withLink.linkedin).toContain("Get instant job alerts on Telegram: https://t.me/example_channel");
    expect(withLink.whatsapp).not.toContain("t.me");
  });
  it("derives the join link from the setting, else a public @handle", () => {
    expect(telegramJoinUrl("https://t.me/set_in_admin", "@other_channel")).toBe("https://t.me/set_in_admin");
    expect(telegramJoinUrl(null, "@example_channel")).toBe("https://t.me/example_channel");
    expect(telegramJoinUrl(null, "-1001234567890")).toBeNull();
    expect(telegramJoinUrl(null, null)).toBeNull();
  });
});
