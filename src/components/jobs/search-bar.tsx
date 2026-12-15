import { buttonClass } from "@/components/ui/button";
import { SearchIcon } from "@/components/ui/icons";

/** Plain GET form: works without JavaScript and lands on /jobs?q=… */
export function SearchBar({ defaultValue }: { defaultValue?: string }) {
  return (
    <form action="/jobs" role="search" className="flex w-full gap-2 rounded-2xl bg-white p-2 shadow-lg ring-1 ring-slate-200">
      <label className="flex min-w-0 flex-1 items-center gap-3 pl-3">
        <SearchIcon className="shrink-0 text-xl text-slate-400" />
        <span className="sr-only">Search jobs</span>
        <input
          type="search"
          name="q"
          defaultValue={defaultValue}
          maxLength={100}
          placeholder="Job title, company or city"
          className="h-12 w-full min-w-0 bg-transparent text-base text-slate-900 placeholder:text-slate-400 focus:outline-none"
        />
      </label>
      <button type="submit" className={buttonClass("primary", "lg", "rounded-xl")}>
        Search
      </button>
    </form>
  );
}
