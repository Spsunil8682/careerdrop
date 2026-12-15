import type { ReactNode } from "react";

/**
 * Renders the plain-text JD format admins type: blank lines separate blocks,
 * "## " starts a heading and lines starting with "- " form a bullet list.
 * Text is rendered as React children, so no HTML from the JD is ever executed.
 */
export function JobDescription({ text }: { text: string }) {
  const blocks = text.replace(/\r\n/g, "\n").split(/\n{2,}/);
  const out: ReactNode[] = [];

  blocks.forEach((block, i) => {
    const lines = block.split("\n").map((l) => l.trim()).filter(Boolean);
    if (lines.length === 0) return;

    if (lines[0].startsWith("## ")) {
      out.push(
        <h3 key={`h-${i}`} className="mt-8 text-base font-semibold text-slate-900 first:mt-0">
          {lines[0].slice(3)}
        </h3>,
      );
      lines.shift();
      if (lines.length === 0) return;
    }

    if (lines.every((l) => /^[-*•]\s+/.test(l))) {
      out.push(
        <ul key={`ul-${i}`} className="mt-3 list-disc space-y-1.5 pl-5 marker:text-brand-600">
          {lines.map((l, j) => (
            <li key={j}>{l.replace(/^[-*•]\s+/, "")}</li>
          ))}
        </ul>,
      );
    } else {
      out.push(
        <p key={`p-${i}`} className="mt-3 whitespace-pre-line first:mt-0">
          {lines.join("\n")}
        </p>,
      );
    }
  });

  return <div className="text-[15px] leading-7 text-slate-700">{out}</div>;
}
