import { AlertTriangleIcon, SearchXIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

function Panel({ icon, title, description, action, className, role }: { icon: ReactNode; title: string; description: string; action?: ReactNode; className?: string; role?: "alert" }) {
  return (
    <div role={role} className={cn("flex flex-col items-center rounded-2xl border border-dashed bg-card px-6 py-14 text-center", className)}>
      <span className="flex size-12 items-center justify-center rounded-full bg-muted text-muted-foreground [&>svg]:size-6">{icon}</span>
      <h3 className="mt-4 text-base font-semibold">{title}</h3>
      <p className="mt-1 max-w-sm text-sm text-muted-foreground">{description}</p>
      {action && <div className="mt-5 flex flex-wrap justify-center gap-2">{action}</div>}
    </div>
  );
}

export const EmptyState = (p: { title: string; description: string; action?: ReactNode; className?: string }) => <Panel icon={<SearchXIcon />} {...p} />;
export const ErrorState = (p: { title?: string; description?: string; action?: ReactNode; className?: string }) => (
  <Panel role="alert" icon={<AlertTriangleIcon />} title={p.title ?? "Something went wrong"} description={p.description ?? "We couldn't load this right now. Please try again."} action={p.action} className={p.className} />
);
