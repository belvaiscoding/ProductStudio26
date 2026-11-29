import clsx from "clsx";

export function Logo({ className, light }: { className?: string; light?: boolean }) {
  return (
    <span className={clsx("inline-flex items-center gap-2", className)}>
      <svg viewBox="0 0 28 28" className="size-7" aria-hidden>
        <rect width="28" height="28" rx="8" className={light ? "fill-white/15" : "fill-brand-600"} />
        <path d="M8 17.5c1.4 1.6 3.4 2.5 6 2.5 3.3 0 5.4-1.6 5.4-4 0-5-10.4-2.6-10.4-7.4C9 6.4 11 5 13.8 5c2 0 3.7.7 5 2" fill="none" stroke="white" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
      <span className={clsx("text-[17px] font-semibold tracking-tight", light ? "text-white" : "text-slate-900")}>Serona</span>
    </span>
  );
}
