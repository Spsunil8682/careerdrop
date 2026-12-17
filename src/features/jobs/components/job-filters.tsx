"use client";

import { SearchIcon, SlidersHorizontalIcon, XIcon } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import {
  EMPLOYMENT_TYPES, EMPLOYMENT_TYPE_LABELS, EXPERIENCE_BUCKETS, POSTED_WITHIN_OPTIONS, SALARY_FILTER_LPA, WORK_MODES, WORK_MODE_LABELS,
} from "@/config/options";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { activeFilterCount, filtersToSearchParams, type JobFilters } from "@/validators/filters";

export interface FilterOptions {
  categories: { name: string; slug: string }[];
  sources: { name: string; slug: string }[];
  cities: { name: string; slug: string; count: number }[];
  skills: { name: string; slug: string; count: number }[];
}

function toggle<T>(list: T[], value: T): T[] {
  return list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
}

function CheckGroup<T extends string>({ legend, options, selected, onChange, scroll }: { legend: string; options: { value: T; label: string }[]; selected: T[]; onChange: (next: T[]) => void; scroll?: boolean }) {
  if (!options.length) return null;
  return (
    <fieldset className="space-y-2">
      <legend className="mb-1 text-sm font-semibold">{legend}</legend>
      <div className={scroll ? "space-y-1.5 lg:max-h-48 lg:overflow-y-auto lg:pr-1" : "space-y-1.5"}>
        {options.map((o) => (
          <label key={o.value} className="flex cursor-pointer items-center gap-2 text-sm">
            <input type="checkbox" className="size-4 rounded border-input accent-brand" checked={selected.includes(o.value)} onChange={() => onChange(toggle(selected, o.value))} />
            <span>{o.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function Panel({ filters, options, update, locked }: { filters: JobFilters; options: FilterOptions; update: (patch: Partial<JobFilters>) => void; locked: (keyof JobFilters)[] }) {
  const show = (key: keyof JobFilters) => !locked.includes(key);
  return (
    <div className="space-y-6">
      {show("category") && <CheckGroup legend="Category" scroll selected={filters.category} onChange={(category) => update({ category })} options={options.categories.map((c) => ({ value: c.slug, label: c.name }))} />}
      {show("experience") && <CheckGroup legend="Experience" selected={filters.experience} onChange={(experience) => update({ experience })} options={EXPERIENCE_BUCKETS.map((b) => ({ value: b.id, label: b.label }))} />}
      {show("city") && <div className="space-y-2">
        <Label htmlFor="f-city" className="font-semibold">Location</Label>
        <NativeSelect id="f-city" value={filters.city ?? ""} onChange={(e) => update({ city: e.target.value || undefined })}>
          <option value="">Anywhere</option>
          {options.cities.map((c) => <option key={c.slug} value={c.slug}>{c.name} ({c.count})</option>)}
        </NativeSelect>
      </div>}
      <CheckGroup legend="Skills" scroll selected={filters.skills} onChange={(skills) => update({ skills })} options={options.skills.map((s) => ({ value: s.slug, label: s.name }))} />
      <div className="space-y-2">
        <Label htmlFor="f-salary" className="font-semibold">Minimum salary</Label>
        <NativeSelect id="f-salary" value={filters.salaryLpa ?? ""} onChange={(e) => update({ salaryLpa: e.target.value ? Number(e.target.value) : undefined })}>
          <option value="">Any</option>
          {SALARY_FILTER_LPA.map((n) => <option key={n} value={n}>₹{n} LPA and above</option>)}
        </NativeSelect>
      </div>
      {show("workMode") && <CheckGroup legend="Work mode" selected={filters.workMode} onChange={(workMode) => update({ workMode })} options={WORK_MODES.map((m) => ({ value: m, label: WORK_MODE_LABELS[m] }))} />}
      {show("employmentType") && <CheckGroup legend="Job type" selected={filters.employmentType} onChange={(employmentType) => update({ employmentType })} options={EMPLOYMENT_TYPES.map((t) => ({ value: t, label: EMPLOYMENT_TYPE_LABELS[t] }))} />}
      <div className="space-y-2">
        <Label htmlFor="f-posted" className="font-semibold">Date posted</Label>
        <NativeSelect id="f-posted" value={filters.postedWithin ?? ""} onChange={(e) => update({ postedWithin: e.target.value ? Number(e.target.value) : undefined })}>
          <option value="">Any time</option>
          {POSTED_WITHIN_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </NativeSelect>
      </div>
      <CheckGroup legend="Job source" selected={filters.source} onChange={(source) => update({ source })} options={options.sources.map((s) => ({ value: s.slug, label: s.name }))} />
    </div>
  );
}

/**
 * Filter state lives in the URL: every change navigates, the server re-renders the results, and
 * any filtered view can be shared or bookmarked. The search box is debounced.
 */
export function JobFilterBar({ filters, options, total, basePath = "/jobs", lockedKeys = [] }: { filters: JobFilters; options: FilterOptions; total: number; basePath?: string; lockedKeys?: (keyof JobFilters)[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();
  const [query, setQuery] = useState(filters.q ?? "");
  const debounced = useDebouncedValue(query, 350);
  const [open, setOpen] = useState(false);
  const latest = useRef(filters);
  useEffect(() => { latest.current = filters; });

  function navigate(next: Partial<JobFilters>) {
    const merged = { ...latest.current, ...next, page: 1 };
    const qs = filtersToSearchParams(merged).toString();
    startTransition(() => router.push(qs ? `${basePath}?${qs}` : basePath, { scroll: false }));
  }

  // Push the debounced search term; skip when it already matches the URL.
  useEffect(() => {
    const term = debounced.trim() || undefined;
    if (term !== latest.current.q && pathname === basePath) navigate({ q: term });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced]);

  // Keep the input in sync when filters are cleared from elsewhere (back button, "clear all").
  const [seenQ, setSeenQ] = useState(filters.q);
  if (seenQ !== filters.q) {
    setSeenQ(filters.q);
    setQuery(filters.q ?? "");
  }

  const count = activeFilterCount(filters);
  const clear = () => { setQuery(""); startTransition(() => router.push(basePath, { scroll: false })); };

  return (
    <div className="space-y-4" data-pending={pending || undefined}>
      <form role="search" onSubmit={(e) => { e.preventDefault(); navigate({ q: query.trim() || undefined }); }} className="relative">
        <label htmlFor="job-search" className="sr-only">Search jobs by title, company, skill or location</label>
        <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
        <Input id="job-search" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search title, company, skill, city" className="h-11 pl-9 text-base sm:text-sm" autoComplete="off" />
      </form>

      <div className="flex items-center justify-between gap-3 lg:hidden">
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger render={<Button variant="outline" />}>
            <SlidersHorizontalIcon /> Filters{count > 0 && <span className="ml-1 rounded-full bg-brand px-1.5 text-xs font-semibold text-brand-foreground">{count}</span>}
          </SheetTrigger>
          <SheetContent side="left" className="w-[88vw] max-w-sm">
            <SheetHeader>
              <SheetTitle>Filters</SheetTitle>
              <SheetDescription>{total} {total === 1 ? "job" : "jobs"} match</SheetDescription>
            </SheetHeader>
            <div className="flex-1 overflow-y-auto px-4 pb-4"><Panel filters={filters} options={options} update={navigate} locked={lockedKeys} /></div>
            <SheetFooter className="border-t sm:flex-row">
              <Button variant="outline" className="flex-1" onClick={clear} disabled={count === 0 && !filters.q}>Clear all</Button>
              <Button className="flex-1" onClick={() => setOpen(false)}>Show {total} {total === 1 ? "job" : "jobs"}</Button>
            </SheetFooter>
          </SheetContent>
        </Sheet>
        {(count > 0 || filters.q) && <Button variant="ghost" size="sm" onClick={clear}><XIcon /> Clear</Button>}
      </div>

      <aside aria-label="Filters" className="hidden rounded-2xl border bg-card p-5 lg:block">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-semibold">Filters</h2>
          {(count > 0 || filters.q) && <Button variant="ghost" size="sm" onClick={clear}><XIcon /> Clear all</Button>}
        </div>
        <Panel filters={filters} options={options} update={navigate} locked={lockedKeys} />
      </aside>
    </div>
  );
}
