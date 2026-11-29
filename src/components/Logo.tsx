import clsx from "clsx";

/**
 * Serona's mark: the "Handoff S". An S traced between two dots. One dot is the hospital asking, the other is the
 * hospital that has the chart, and the path between them is the transfer Serona owns.
 * The same drawing is the favicon (src/app/icon.svg).
 */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={clsx("size-8 shrink-0", className)} role="img" aria-label="Serona">
      <defs>
        <linearGradient id="serona-tile" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#0a3d3f" />
          <stop offset="0.65" stopColor="#0f7c7a" />
          <stop offset="1" stopColor="#52b8a8" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="18" fill="url(#serona-tile)" />
      <path d="M45 19C45 10 19 10 19 23C19 35 45 29 45 41C45 54 19 53 19 45" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" />
      <circle cx="46" cy="19" r="5" fill="#f2a65a" />
      <circle cx="18" cy="45" r="5" fill="#f2a65a" />
    </svg>
  );
}

/** `compact` drops the wordmark on phones, where the header has no room for it. The mark alone still reads as Serona. */
export function Logo({ className, light, compact }: { className?: string; light?: boolean; compact?: boolean }) {
  return (
    <span className={clsx("group inline-flex items-center gap-2.5", className)}>
      <LogoMark className={clsx("transition-transform duration-300 group-hover:rotate-[-6deg] group-hover:scale-105", light && "ring-1 ring-white/25 rounded-[28%]")} />
      <span className={clsx("text-[18px] font-semibold tracking-tight", light ? "text-white" : "text-brand-900", compact && "max-sm:sr-only")}>Serona</span>
    </span>
  );
}
