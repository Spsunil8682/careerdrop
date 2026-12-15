"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type ReactNode } from "react";
import { buttonClass } from "@/components/ui/button";
import { FilterIcon, SearchIcon } from "@/components/ui/icons";
import { CATEGORIES, EXPERIENCE_LEVELS } from "@/lib/constants";
import { jobsHref } from "@/lib/job-query";
import { cn } from "@/lib/utils";
import type { JobFilters } from "@/types/job";

function toggle<T>(list: T[] | undefined, value: T): T[] {
  const current = list ?? [];
  return current.includes(value)
    ? current.filter((v) => v !== value)
    : [...current, value];
}

function CheckboxGroup<T extends string>({
  legend,
  options,
  selected,
  onToggle,
}: {
  legend: string;
  options: { value: T; label: string }[];
  selected: T[];
  onToggle: (value: T) => void;
}) {
  return (
    <fieldset>
      <legend className="text-sm font-semibold text-slate-900">{legend}</legend>
      <div className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2.5 lg:grid-cols-1">
        {options.map((option) => (
          <label key={option.value} className="flex cursor-pointer items-center gap-2.5 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={selected.includes(option.value)}
              onChange={() => onToggle(option.value)}
              className="size-4 rounded border-slate-300 accent-brand-600"
            />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/**
 * Search box + filter sidebar around the server-rendered results.
 * Filters live in the URL, so results are shareable and the back button works.
 */
export function JobsExplorer({
  filters,
  children,
}: {
  filters: JobFilters;
  children: ReactNode;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [filtersOpen, setFiltersOpen] = useState(false);

  const categories = filters.categories ?? [];
  const experience = filters.experience ?? [];
  const activeCount = categories.length + experience.length;

  function apply(next: JobFilters) {
    // Any filter change goes back to page 1.
    startTransition(() => router.push(jobsHref({ ...next, page: 1 }), { scroll: false }));
  }

  return (
    <div>
      <form
        role="search"
        className="flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          const q = String(new FormData(event.currentTarget).get("q") ?? "").trim();
          apply({ ...filters, q: q || undefined });
        }}
      >
        <label className="flex h-12 min-w-0 flex-1 items-center gap-3 rounded-xl bg-white px-4 ring-1 ring-slate-300 focus-within:ring-2 focus-within:ring-brand-600">
          <SearchIcon className="shrink-0 text-lg text-slate-400" />
          <span className="sr-only">Search by job title, company or location</span>
          <input
            key={filters.q ?? ""}
            type="search"
            name="q"
            defaultValue={filters.q}
            maxLength={100}
            placeholder="Search by job title, company or location"
            className="w-full min-w-0 bg-transparent text-slate-900 placeholder:text-slate-400 focus:outline-none"
          />
        </label>
        <button type="submit" className={buttonClass("primary", "lg", "rounded-xl px-5")}>
          Search
        </button>
      </form>

      <div className="mt-6 grid gap-6 lg:grid-cols-[240px_1fr] lg:gap-8">
        <aside>
          <button
            type="button"
            onClick={() => setFiltersOpen((open) => !open)}
            aria-expanded={filtersOpen}
            aria-controls="job-filters"
            className={buttonClass("secondary", "md", "w-full lg:hidden")}
          >
            <FilterIcon /> Filters{activeCount > 0 && ` (${activeCount})`}
          </button>

          <div
            id="job-filters"
            className={cn(
              "space-y-6 rounded-2xl border border-slate-200 bg-white p-5 lg:sticky lg:top-24 lg:block",
              filtersOpen ? "mt-3 block" : "hidden",
            )}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">Filters</h2>
              {activeCount > 0 && (
                <button
                  type="button"
                  onClick={() => apply({ q: filters.q })}
                  className="text-sm font-medium text-brand-700 hover:underline"
                >
                  Clear all
                </button>
              )}
            </div>
            <CheckboxGroup
              legend="Category"
              options={CATEGORIES}
              selected={categories}
              onToggle={(value) => apply({ ...filters, categories: toggle(categories, value) })}
            />
            <CheckboxGroup
              legend="Experience"
              options={EXPERIENCE_LEVELS}
              selected={experience}
              onToggle={(value) => apply({ ...filters, experience: toggle(experience, value) })}
            />
          </div>
        </aside>

        <section
          aria-busy={isPending}
          className={cn("min-w-0 transition-opacity", isPending && "opacity-50")}
        >
          {children}
        </section>
      </div>
    </div>
  );
}
