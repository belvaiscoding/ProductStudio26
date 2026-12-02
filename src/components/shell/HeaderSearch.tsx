import { Search } from "lucide-react";

/** Always-there patient lookup. A plain GET form, so it works without JavaScript. */
export function HeaderSearch() {
  return (
    <>
      <form action="/patients" role="search" className="relative hidden md:block">
        <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-ink-muted" aria-hidden />
        <input
          type="search"
          name="q"
          autoComplete="off"
          placeholder="Search by name, DOB or MRN"
          aria-label="Find a patient by name, birth date or MRN"
          className="h-9 w-56 rounded-control border border-frost-line bg-surface/80 pl-8 pr-3 text-sm text-ink placeholder:text-ink-muted transition-all duration-[var(--dur-2)] focus:w-72 focus:border-violet focus:outline-none focus:ring-2 focus:ring-violet/20 lg:w-72 lg:focus:w-80 xl:w-96 xl:focus:w-[28rem]"
        />
      </form>
      <a href="/patients" aria-label="Find a patient" className="flex size-9 items-center justify-center rounded-control text-ink-muted hover:bg-muted-wash hover:text-ink md:hidden">
        <Search className="size-5" aria-hidden />
      </a>
    </>
  );
}
