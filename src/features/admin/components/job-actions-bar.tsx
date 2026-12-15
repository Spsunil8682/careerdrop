"use client";

import { ArchiveIcon, EyeIcon, ExternalLinkIcon, RotateCcwIcon, StarIcon, Trash2Icon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { jobLifecycleAction } from "@/app/admin/actions";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { JobStatus } from "@/config/options";
import { useAdminAction } from "./use-admin-action";

export function JobActionsBar({ id, slug, status, isFeatured }: { id: string; slug: string; status: JobStatus; isFeatured: boolean }) {
  const { run, pending } = useAdminAction();
  const router = useRouter();
  const [confirm, setConfirm] = useState(false);
  const act = (a: Parameters<typeof jobLifecycleAction>[1]) => run(() => jobLifecycleAction(id, a));
  return (
    <div className="flex flex-wrap items-center gap-2">
      {(status === "DRAFT" || status === "EXPIRED") && <Button size="sm" disabled={pending} onClick={() => act("publish")}>{status === "EXPIRED" ? "Republish" : "Publish"}</Button>}
      {status === "PUBLISHED" && <Button size="sm" variant="outline" disabled={pending} onClick={() => act("unpublish")}>Unpublish</Button>}
      {status === "PUBLISHED" && <Button size="sm" variant="outline" disabled={pending} onClick={() => act("expire")}>Mark expired</Button>}
      {status !== "ARCHIVED" && <Button size="sm" variant="outline" disabled={pending} onClick={() => act(isFeatured ? "unfeature" : "feature")}><StarIcon /> {isFeatured ? "Unfeature" : "Feature"}</Button>}
      {status !== "ARCHIVED" ? <Button size="sm" variant="outline" disabled={pending} onClick={() => act("archive")}><ArchiveIcon /> Archive</Button> : <Button size="sm" variant="outline" disabled={pending} onClick={() => act("restore")}><RotateCcwIcon /> Restore</Button>}
      <Link href={`/admin/jobs/${id}/preview`} className="inline-flex h-7 items-center gap-1 rounded-lg border px-2.5 text-[0.8rem] font-medium hover:bg-muted"><EyeIcon className="size-3.5" /> Preview</Link>
      {status === "PUBLISHED" && <a href={`/jobs/${slug}`} target="_blank" rel="noreferrer" className="inline-flex h-7 items-center gap-1 rounded-lg border px-2.5 text-[0.8rem] font-medium hover:bg-muted"><ExternalLinkIcon className="size-3.5" /> View live</a>}
      <Button size="sm" variant="ghost" className="text-destructive" disabled={pending} onClick={() => setConfirm(true)}><Trash2Icon /> Delete</Button>
      <Dialog open={confirm} onOpenChange={setConfirm}>
        <DialogContent>
          <DialogHeader><DialogTitle>Delete this job?</DialogTitle><DialogDescription>It and its view and click history will be permanently removed. Archive it instead to just hide it.</DialogDescription></DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirm(false)}>Cancel</Button>
            <Button variant="destructive" onClick={() => { setConfirm(false); run(() => jobLifecycleAction(id, "delete"), { onSuccess: () => router.push("/admin/jobs"), refresh: false }); }}>Delete permanently</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
