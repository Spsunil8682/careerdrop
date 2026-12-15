"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";
import type { ActionResult } from "@/app/admin/_lib/result";

/** Runs a server action, shows its outcome as a toast, and refreshes the page data on success. */
export function useAdminAction() {
  const router = useRouter();
  const [pending, start] = useTransition();
  function run<T>(fn: () => Promise<ActionResult<T>>, opts: { onSuccess?: (r: Extract<ActionResult<T>, { ok: true }>) => void; refresh?: boolean; silent?: boolean } = {}) {
    start(async () => {
      const result = await fn();
      if (result.ok) {
        if (!opts.silent) toast.success(result.message ?? "Done");
        opts.onSuccess?.(result);
        if (opts.refresh !== false) router.refresh();
      } else {
        toast.error(result.error);
      }
    });
  }
  return { run, pending };
}
