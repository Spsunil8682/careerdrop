"use client";

import { MapPinIcon, SearchIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";

/**
 * Home-page search. Title/company/skill and location are joined into one query because the
 * listing searches all of them together.
 */
export function HeroSearch() {
  const router = useRouter();
  const [what, setWhat] = useState("");
  const [where, setWhere] = useState("");
  function submit(e: React.FormEvent) {
    e.preventDefault();
    const q = `${what} ${where}`.replace(/\s+/g, " ").trim();
    router.push(q ? `/jobs?q=${encodeURIComponent(q)}` : "/jobs");
  }
  return (
    <form onSubmit={submit} role="search" action="/jobs" className="mx-auto flex w-full max-w-3xl flex-col gap-2 rounded-2xl border bg-card p-2 shadow-sm sm:flex-row sm:items-center">
      <label className="flex flex-1 items-center gap-2 px-3">
        <SearchIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        <span className="sr-only">Job title, company or skills</span>
        <input name="q" value={what} onChange={(e) => setWhat(e.target.value)} placeholder="Job title, company or skills" className="h-11 w-full bg-transparent text-base outline-none placeholder:text-muted-foreground sm:text-sm" autoComplete="off" />
      </label>
      <label className="flex items-center gap-2 border-t px-3 sm:w-56 sm:border-t-0 sm:border-l">
        <MapPinIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        <span className="sr-only">Location</span>
        <input value={where} onChange={(e) => setWhere(e.target.value)} placeholder="City or remote" className="h-11 w-full bg-transparent text-base outline-none placeholder:text-muted-foreground sm:text-sm" autoComplete="off" />
      </label>
      <Button type="submit" size="lg" className="h-11 sm:px-6">Search jobs</Button>
    </form>
  );
}
