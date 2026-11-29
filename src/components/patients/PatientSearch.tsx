"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Search, X } from "lucide-react";
import { inputClass } from "@/components/ui";

/** Live search: results refresh as you type. The query lives in the URL so back, refresh and links all work. */
export function PatientSearch({ initialQuery }: { initialQuery: string }) {
  const router = useRouter();
  const [value, setValue] = useState(initialQuery);
  const [pending, start] = useTransition();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const go = (next: string) => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      start(() => router.replace(next.trim() ? `/patients?q=${encodeURIComponent(next.trim())}` : "/patients", { scroll: false }));
    }, 160);
  };

  return (
    <div className="relative">
      <Search className="pointer-events-none absolute left-3.5 top-1/2 size-5 -translate-y-1/2 text-slate-400" aria-hidden />
      <input
        type="search"
        value={value}
        autoFocus
        autoComplete="off"
        spellCheck={false}
        onChange={(e) => {
          setValue(e.target.value);
          go(e.target.value);
        }}
        placeholder="Name, birth date, or MRN"
        aria-label="Search patients by name, birth date or MRN"
        className={`${inputClass} h-12 pl-11 pr-11 text-base`}
      />
      {value && (
        <button
          type="button"
          aria-label="Clear search"
          onClick={() => {
            setValue("");
            go("");
          }}
          className="absolute right-3 top-1/2 flex size-7 -translate-y-1/2 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-700"
        >
          <X className="size-4" />
        </button>
      )}
      <span aria-hidden className={`absolute inset-x-3 bottom-0 h-0.5 overflow-hidden rounded-full transition-opacity ${pending ? "opacity-100" : "opacity-0"}`}>
        <span className="block h-full w-1/3 animate-sweep rounded-full bg-brand-500" />
      </span>
    </div>
  );
}
