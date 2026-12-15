"use client";

import Link from "next/link";
import { resolveReportAction } from "@/app/admin/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { REPORT_REASON_LABELS, type JobStatus, type ReportReason, type ReportStatus } from "@/config/options";
import { formatDate } from "@/lib/dates";
import { StatusBadge } from "./status-badge";
import { useAdminAction } from "./use-admin-action";

export interface ReportRow { id: string; reason: ReportReason; details: string | null; reporterEmail: string | null; status: ReportStatus; createdAt: string; resolutionNote: string | null; job: { id: string; title: string; company: string; status: JobStatus } }

export function ReportsList({ reports }: { reports: ReportRow[] }) {
  const { run, pending } = useAdminAction();
  return (
    <ul className="space-y-3">
      {reports.map((r) => (
        <li key={r.id} className="space-y-3 rounded-xl border bg-card p-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <Link href={`/admin/jobs/${r.job.id}`} className="font-medium hover:underline">{r.job.title}</Link>
              <p className="text-sm text-muted-foreground">{r.job.company} · reported {formatDate(r.createdAt)}</p>
            </div>
            <div className="flex gap-1.5"><StatusBadge status={r.job.status} /><Badge variant={r.status === "OPEN" ? "default" : "outline"}>{r.status === "OPEN" ? "Open" : r.status === "RESOLVED" ? "Resolved" : "Dismissed"}</Badge></div>
          </div>
          <p className="text-sm"><strong>{REPORT_REASON_LABELS[r.reason]}</strong>{r.details ? `: ${r.details}` : ""}</p>
          {r.reporterEmail && <p className="text-xs text-muted-foreground">Reporter: {r.reporterEmail}</p>}
          {r.resolutionNote && <p className="text-xs text-muted-foreground">Note: {r.resolutionNote}</p>}
          {r.status === "OPEN" && (
            <div className="flex flex-wrap gap-2">
              {r.job.status === "PUBLISHED" && <Button size="sm" disabled={pending} onClick={() => run(() => resolveReportAction({ id: r.id, outcome: "RESOLVED", expireJob: true }))}>Expire job and resolve</Button>}
              <Button size="sm" variant="outline" disabled={pending} onClick={() => run(() => resolveReportAction({ id: r.id, outcome: "RESOLVED" }))}>Mark resolved</Button>
              <Button size="sm" variant="ghost" disabled={pending} onClick={() => run(() => resolveReportAction({ id: r.id, outcome: "DISMISSED" }))}>Dismiss</Button>
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}
