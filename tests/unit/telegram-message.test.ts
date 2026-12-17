import { describe, expect, it } from "vitest";
import { buildTelegramChannelPost, escapeTelegramHtml } from "@/lib/social";

const base = {
  title: "Senior React Developer",
  company: { name: "Acme Technologies" },
  experienceText: "3-5 years",
  location: "Bengaluru, Karnataka, India",
  city: "Bengaluru",
  workMode: "HYBRID" as const,
  skills: [{ name: "React" }, { name: "TypeScript" }],
  salaryText: "₹18-26 LPA",
  category: { name: "Frontend Development" },
};

describe("Telegram channel post", () => {
  it("states the facts and ends with a link to the CareerDrop job page", () => {
    const text = buildTelegramChannelPost(base as never, "https://careerdrop.example/jobs/senior-react-developer-acme");
    expect(text).toContain("<b>Senior React Developer</b>");
    expect(text).toContain("🏢 Acme Technologies");
    expect(text).toContain("📍 Bengaluru, Karnataka, India");
    expect(text).toContain("💼 3-5 years");
    expect(text).toContain("💰 ₹18-26 LPA");
    expect(text).toContain("🛠 React, TypeScript");
    expect(text.trim().endsWith('<a href="https://careerdrop.example/jobs/senior-react-developer-acme">View details and apply</a>')).toBe(true);
  });
  it("leaves out facts that aren't known instead of inventing them", () => {
    const text = buildTelegramChannelPost({ ...base, experienceText: null, salaryText: null, skills: [] } as never, "https://careerdrop.example/jobs/x");
    expect(text).not.toContain("💼");
    expect(text).not.toContain("💰");
    expect(text).not.toContain("🛠");
  });
  it("escapes markup so a job title can't inject HTML into the channel", () => {
    const text = buildTelegramChannelPost({ ...base, title: 'Dev <b>& "Ops"</b>', company: { name: "A&B <i>Co</i>" } } as never, "https://careerdrop.example/jobs/x?a=1&b=2");
    expect(text).toContain("<b>Dev &lt;b&gt;&amp; \"Ops\"&lt;/b&gt;</b>");
    expect(text).toContain("A&amp;B &lt;i&gt;Co&lt;/i&gt;");
    expect(text).toContain('href="https://careerdrop.example/jobs/x?a=1&amp;b=2"');
    expect(escapeTelegramHtml("<&>")).toBe("&lt;&amp;&gt;");
  });
});
