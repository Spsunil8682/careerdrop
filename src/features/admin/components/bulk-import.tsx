"use client";

import { CheckCircle2Icon, XCircleIcon } from "lucide-react";
import { useState, useTransition } from "react";
import { bulkImportAction } from "@/app/admin/actions";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

type Row = { index: number; title: string; status: "created" | "failed"; message: string; id?: string };

const EXAMPLE = `[
  {
    "title": "Frontend Developer",
    "company": { "name": "Example Pvt Ltd" },
    "categorySlug": "frontend-development",
    "workMode": "HYBRID",
    "employmentType": "FULL_TIME",
    "city": "Pune", "country": "IN", "location": "Pune, Maharashtra (Hybrid)",
    "experienceMin": 2, "experienceMax": 4,
    "skills": ["React", "TypeScript"],
    "description": "Write at least eighty characters of description here so that the job passes the publish checks for the public site.",
    "applicationMethods": [{ "type": "EXTERNAL_LINK", "url": "https://example.com/careers/frontend" }]
  }
]`;

export function BulkImport() {
  const [json, setJson] = useState("");
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [publish, setPublish] = useState(false);

  function submit() {
    setError(null);
    setRows(null);
    let text = json;
    if (publish) {
      try {
        const parsed = JSON.parse(json);
        const list = Array.isArray(parsed) ? parsed : parsed?.jobs;
        if (Array.isArray(list)) text = JSON.stringify(list.map((j: Record<string, unknown>) => (j && typeof j === "object" && "job" in j ? j : { job: j, publish: true })));
      } catch { /* the server reports invalid JSON */ }
    }
    start(async () => {
      const r = await bulkImportAction(text);
      if (r.ok) setRows(r.data!.results);
      else setError(r.error);
    });
  }

  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <label htmlFor="bulk-json" className="text-sm font-medium">Jobs as JSON</label>
        <Textarea id="bulk-json" rows={14} value={json} onChange={(e) => setJson(e.target.value)} placeholder={EXAMPLE} className="font-mono text-xs" spellCheck={false} />
        <p className="text-xs text-muted-foreground">An array of up to 50 jobs, using the same fields as the API. Duplicates are skipped and reported. Jobs are saved as drafts unless you tick publish.</p>
      </div>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="size-4 accent-brand" checked={publish} onChange={(e) => setPublish(e.target.checked)} /> Publish jobs that pass the checks (otherwise save as drafts)</label>
      <div className="flex gap-2">
        <Button onClick={submit} disabled={pending || !json.trim()}>{pending ? "Importing…" : "Import jobs"}</Button>
        <Button variant="ghost" onClick={() => setJson(EXAMPLE)}>Insert example</Button>
      </div>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {rows && (
        <ul className="divide-y rounded-xl border bg-card" aria-label="Import results">
          {rows.map((r) => (
            <li key={r.index} className="flex items-start gap-3 p-3 text-sm">
              {r.status === "created" ? <CheckCircle2Icon className="mt-0.5 size-4 text-brand-ink" aria-label="Imported" /> : <XCircleIcon className="mt-0.5 size-4 text-destructive" aria-label="Failed" />}
              <div className="min-w-0 flex-1"><p className="font-medium">#{r.index + 1} {r.title}</p><p className="text-muted-foreground">{r.message}</p></div>
              {r.id && <a href={`/admin/jobs/${r.id}`} className="shrink-0 underline">Open</a>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
