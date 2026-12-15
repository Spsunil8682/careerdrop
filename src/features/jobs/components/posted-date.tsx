"use client";
import { useSyncExternalStore } from "react";
import { formatDate, formatRelative } from "@/lib/dates";

const subscribe = () => () => {};

/** Relative date computed in the browser, so cached pages never show a stale "2 days ago". */
export function PostedDate({ date, prefix = "" }: { date: string | Date | null; prefix?: string }) {
  const mounted = useSyncExternalStore(subscribe, () => true, () => false);
  if (!date) return null;
  const iso = new Date(date).toISOString();
  return (
    <time dateTime={iso} title={formatDate(date) ?? undefined}>
      {prefix}
      {mounted ? formatRelative(date) : formatDate(date)}
    </time>
  );
}
