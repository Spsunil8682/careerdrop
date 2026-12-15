"use client";

import { ArchiveIcon, EyeIcon, MoreHorizontalIcon, PencilIcon, RotateCcwIcon, StarIcon, Trash2Icon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { bulkLifecycleAction, jobLifecycleAction } from "@/app/admin/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { JobStatus } from "@/config/options";
import { formatDate } from "@/lib/dates";
import { StatusBadge } from "./status-badge";
import { useAdminAction } from "./use-admin-action";

export interface AdminJobRow {
  id: string;
  title: string;
  slug: string;
  company: string;
  category: string | null;
  source: string | null;
  status: JobStatus;
  isFeatured: boolean;
  isDemo: boolean;
  updatedAt: string;
  expiresAt: string | null;
}

type Lifecycle = Parameters<typeof jobLifecycleAction>[1];

export function JobsTable({ rows }: { rows: AdminJobRow[] }) {
  const { run, pending } = useAdminAction();
  const [selected, setSelected] = useState<string[]>([]);
  const [confirmDelete, setConfirmDelete] = useState<AdminJobRow | null>(null);
  const allSelected = rows.length > 0 && selected.length === rows.length;
  const toggle = (id: string) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  const act = (id: string, action: Lifecycle) => run(() => jobLifecycleAction(id, action));
  const bulk = (action: Parameters<typeof bulkLifecycleAction>[1]) => run(() => bulkLifecycleAction(selected, action), { onSuccess: () => setSelected([]) });

  return (
    <div className="space-y-3">
      {selected.length > 0 && (
        <div role="region" aria-label="Bulk actions" className="flex flex-wrap items-center gap-2 rounded-xl border bg-muted/50 p-2.5 text-sm">
          <span className="px-1 font-medium">{selected.length} selected</span>
          <Button size="sm" variant="outline" disabled={pending} onClick={() => bulk("publish")}>Publish</Button>
          <Button size="sm" variant="outline" disabled={pending} onClick={() => bulk("unpublish")}>Unpublish</Button>
          <Button size="sm" variant="outline" disabled={pending} onClick={() => bulk("feature")}>Feature</Button>
          <Button size="sm" variant="outline" disabled={pending} onClick={() => bulk("expire")}>Mark expired</Button>
          <Button size="sm" variant="outline" disabled={pending} onClick={() => bulk("archive")}>Archive</Button>
          <Button size="sm" variant="ghost" onClick={() => setSelected([])}>Clear</Button>
        </div>
      )}
      <div className="overflow-x-auto rounded-xl border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-10"><input type="checkbox" aria-label="Select all jobs on this page" className="size-4 accent-brand" checked={allSelected} onChange={() => setSelected(allSelected ? [] : rows.map((r) => r.id))} /></TableHead>
              <TableHead>Job</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="hidden md:table-cell">Category</TableHead>
              <TableHead className="hidden lg:table-cell">Source</TableHead>
              <TableHead className="hidden sm:table-cell">Updated</TableHead>
              <TableHead className="w-10"><span className="sr-only">Actions</span></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r) => (
              <TableRow key={r.id} data-state={selected.includes(r.id) ? "selected" : undefined}>
                <TableCell><input type="checkbox" aria-label={`Select ${r.title}`} className="size-4 accent-brand" checked={selected.includes(r.id)} onChange={() => toggle(r.id)} /></TableCell>
                <TableCell className="max-w-xs whitespace-normal">
                  <Link href={`/admin/jobs/${r.id}`} className="font-medium hover:underline">{r.title}</Link>
                  <p className="text-xs text-muted-foreground">{r.company}</p>
                  <div className="mt-1 flex gap-1">
                    {r.isFeatured && <Badge variant="secondary" className="gap-1"><StarIcon className="size-3" /> Featured</Badge>}
                    {r.isDemo && <Badge variant="outline">Demo</Badge>}
                  </div>
                </TableCell>
                <TableCell><StatusBadge status={r.status} /></TableCell>
                <TableCell className="hidden md:table-cell">{r.category ?? <span className="text-muted-foreground">None</span>}</TableCell>
                <TableCell className="hidden lg:table-cell">{r.source ?? <span className="text-muted-foreground">None</span>}</TableCell>
                <TableCell className="hidden text-muted-foreground sm:table-cell">{formatDate(r.updatedAt)}</TableCell>
                <TableCell>
                  <DropdownMenu>
                    <DropdownMenuTrigger render={<Button variant="ghost" size="icon" aria-label={`Actions for ${r.title}`} />}><MoreHorizontalIcon /></DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-48">
                      <DropdownMenuItem render={<Link href={`/admin/jobs/${r.id}`} />}><PencilIcon /> Edit</DropdownMenuItem>
                      <DropdownMenuItem render={<Link href={`/admin/jobs/${r.id}/preview`} />}><EyeIcon /> Preview</DropdownMenuItem>
                      <DropdownMenuSeparator />
                      {r.status === "DRAFT" && <DropdownMenuItem onClick={() => act(r.id, "publish")}>Publish</DropdownMenuItem>}
                      {r.status === "PUBLISHED" && <DropdownMenuItem onClick={() => act(r.id, "unpublish")}>Unpublish</DropdownMenuItem>}
                      {r.status === "PUBLISHED" && <DropdownMenuItem onClick={() => act(r.id, "expire")}>Mark as expired</DropdownMenuItem>}
                      {r.status === "EXPIRED" && <DropdownMenuItem onClick={() => act(r.id, "publish")}>Republish</DropdownMenuItem>}
                      {r.status !== "ARCHIVED" && <DropdownMenuItem onClick={() => act(r.id, r.isFeatured ? "unfeature" : "feature")}>{r.isFeatured ? "Remove from featured" : "Mark as featured"}</DropdownMenuItem>}
                      {r.status !== "ARCHIVED" ? <DropdownMenuItem onClick={() => act(r.id, "archive")}><ArchiveIcon /> Archive</DropdownMenuItem> : <DropdownMenuItem onClick={() => act(r.id, "restore")}><RotateCcwIcon /> Restore</DropdownMenuItem>}
                      <DropdownMenuSeparator />
                      <DropdownMenuItem variant="destructive" onClick={() => setConfirmDelete(r)}><Trash2Icon /> Delete</DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <Dialog open={confirmDelete !== null} onOpenChange={(o) => !o && setConfirmDelete(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete this job?</DialogTitle>
            <DialogDescription>&quot;{confirmDelete?.title}&quot; and its view and click history will be permanently removed. To just hide it, archive it instead.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmDelete(null)}>Cancel</Button>
            <Button variant="destructive" disabled={pending} onClick={() => { const id = confirmDelete!.id; setConfirmDelete(null); act(id, "delete"); }}>Delete permanently</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
