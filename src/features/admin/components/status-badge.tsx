import { Badge } from "@/components/ui/badge";
import { JOB_STATUS_LABELS, type JobStatus } from "@/config/options";
import { cn } from "@/lib/utils";

const STYLE: Record<JobStatus, string> = {
  PUBLISHED: "bg-brand-soft text-brand-ink dark:bg-brand/15 dark:text-brand",
  DRAFT: "bg-muted text-muted-foreground",
  EXPIRED: "bg-destructive/10 text-destructive",
  ARCHIVED: "bg-muted text-muted-foreground line-through",
};

export function StatusBadge({ status, className }: { status: JobStatus; className?: string }) {
  return <Badge variant="secondary" className={cn(STYLE[status], className)}>{JOB_STATUS_LABELS[status]}</Badge>;
}
