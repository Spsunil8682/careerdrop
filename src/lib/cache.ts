import { revalidateTag } from "next/cache";
import { logger } from "./logger";

/** Cache tags for public data. Every `'use cache'` read function is tagged with one or more of these. */
export const TAGS = {
  jobs: "jobs",
  job: (slug: string) => `job:${slug}`,
  catalog: "catalog",
  settings: "settings",
} as const;

/**
 * Expires cached public data immediately, so an admin's change is visible on the next request.
 * Safe to call from server actions and route handlers; outside a Next.js request (unit and
 * integration tests, scripts) there is no cache to clear, so it is a no-op.
 */
export function invalidate(...tags: string[]): void {
  for (const tag of new Set(tags)) {
    try {
      revalidateTag(tag, { expire: 0 });
    } catch (error) {
      logger.debug("cache invalidation skipped", { tag, reason: error instanceof Error ? error.message : String(error) });
    }
  }
}
