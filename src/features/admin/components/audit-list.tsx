import { formatDate } from "@/lib/dates";

interface Entry { id: string; createdAt: Date; actorType: string; actorLabel: string | null; action: string; summary: string | null }

export function AuditList({ entries, empty }: { entries: Entry[]; empty: string }) {
  if (entries.length === 0) return <p className="text-sm text-muted-foreground">{empty}</p>;
  return (
    <ol className="divide-y">
      {entries.map((e) => (
        <li key={e.id} className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 py-2.5 text-sm">
          <time dateTime={e.createdAt.toISOString()} className="w-44 shrink-0 text-xs text-muted-foreground">{formatDate(e.createdAt)} {e.createdAt.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Kolkata" })}</time>
          <span className="min-w-0 flex-1">{e.summary ?? e.action}</span>
          <span className="text-xs text-muted-foreground">{e.actorType === "ADMIN" ? (e.actorLabel ?? "Admin") : e.actorType === "API_KEY" ? `API: ${e.actorLabel ?? "key"}` : "System"}</span>
        </li>
      ))}
    </ol>
  );
}
