import { Search } from "lucide-react";

/** Always-there patient lookup. A plain GET form, so it works without JavaScript and lands on live results. */
export function HeaderSearch() {
  return (
    <>
      <form action="/patients" role="search" className="relative hidden md:block">
        <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-brand-100/70" aria-hidden />
        <input
          type="search"
          name="q"
          autoComplete="off"
          placeholder="Find a patient"
          aria-label="Find a patient by name, birth date or MRN"
          className="h-9 rounded-lg border border-white/15 bg-white/10 pl-8 pr-3 text-sm text-white placeholder:text-brand-100/60 transition-all duration-200 focus:w-64 focus:border-white/40 focus:bg-white/15 focus:outline-none focus:ring-0 md:w-36 md:focus:w-52 xl:w-52 xl:focus:w-72"
        />
      </form>
      <a href="/patients" aria-label="Find a patient" className="flex size-9 items-center justify-center rounded-lg text-white hover:bg-white/10 md:hidden">
        <Search className="size-5" aria-hidden />
      </a>
    </>
  );
}
