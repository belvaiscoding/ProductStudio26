import clsx from "clsx";

/** Tiny aurora-gradient mark — the only place a gradient sits on a small UI element. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" className={clsx("size-3.5 shrink-0", className)} aria-hidden>
      <defs>
        <linearGradient id="serona-dot" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="var(--color-aurora-petal)" />
          <stop offset="0.45" stopColor="var(--color-aurora-rose)" />
          <stop offset="1" stopColor="var(--color-aurora-sky)" />
        </linearGradient>
      </defs>
      <circle cx="8" cy="8" r="7" fill="url(#serona-dot)" />
    </svg>
  );
}

/** Violet Fraunces wordmark with the aurora dot. */
export function Logo({ className, light, compact }: { className?: string; light?: boolean; compact?: boolean }) {
  return (
    <span className={clsx("inline-flex items-center gap-2", className)}>
      <LogoMark />
      <span
        className={clsx(
          "font-display text-[20px] leading-none tracking-tight",
          light ? "text-ink" : "text-violet",
          compact && "max-sm:sr-only",
        )}
      >
        Serona
      </span>
    </span>
  );
}
