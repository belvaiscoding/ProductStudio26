import clsx from "clsx";

/*
  Brand mark: eight overlapping petals around a white centre.
  Day uses translucent filled petals, night uses glowing outlines on a deep tile.
  Brand artwork, so the hex values live here rather than in the theme tokens.
*/
const PETALS = [
  "M50.00 50.00C67.25 37.96 64.25 16.46 50.00 7.00C35.75 16.46 32.75 37.96 50.00 50.00Z",
  "M50.00 50.00C70.71 53.68 83.79 36.36 80.41 19.59C63.64 16.21 46.32 29.29 50.00 50.00Z",
  "M50.00 50.00C62.04 67.25 83.54 64.25 93.00 50.00C83.54 35.75 62.04 32.75 50.00 50.00Z",
  "M50.00 50.00C46.32 70.71 63.64 83.79 80.41 80.41C83.79 63.64 70.71 46.32 50.00 50.00Z",
  "M50.00 50.00C32.75 62.04 35.75 83.54 50.00 93.00C64.25 83.54 67.25 62.04 50.00 50.00Z",
  "M50.00 50.00C29.29 46.32 16.21 63.64 19.59 80.41C36.36 83.79 53.68 70.71 50.00 50.00Z",
  "M50.00 50.00C37.96 32.75 16.46 35.75 7.00 50.00C16.46 64.25 37.96 67.25 50.00 50.00Z",
  "M50.00 50.00C53.68 29.29 36.36 16.21 19.59 19.59C16.21 36.36 29.29 53.68 50.00 50.00Z",
];
const DAY_FILLS = ["#d26bb0", "#7f93ee", "#e07fb9", "#e58cc6", "#9262dc", "#c068c4", "#8f62d2", "#b494e8"];

function DayMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 100" className={clsx("logo-day size-8 shrink-0", className)} aria-hidden>
      {PETALS.map((d, i) => (
        <path key={i} d={d} fill={DAY_FILLS[i]} fillOpacity="0.72" />
      ))}
      <circle cx="50" cy="50" r="6.5" fill="#ffffff" />
    </svg>
  );
}

function NightMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 100" className={clsx("logo-night size-8 shrink-0", className)} aria-hidden>
      <defs>
        <linearGradient id="serona-night-line" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ff8ad0" />
          <stop offset="0.55" stopColor="#c58cff" />
          <stop offset="1" stopColor="#7fb0ff" />
        </linearGradient>
        <radialGradient id="serona-night-glow">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.95" />
          <stop offset="0.5" stopColor="#d8b8ff" stopOpacity="0.45" />
          <stop offset="1" stopColor="#8f6aff" stopOpacity="0" />
        </radialGradient>
      </defs>
      {PETALS.map((d, i) => (
        <path key={i} d={d} fill="#b58cff" fillOpacity="0.08" stroke="url(#serona-night-line)" strokeWidth="1.6" strokeLinejoin="round" />
      ))}
      <circle cx="50" cy="50" r="16" fill="url(#serona-night-glow)" />
      <circle cx="50" cy="50" r="5.5" fill="#ffffff" />
    </svg>
  );
}

export function LogoMark({ className }: { className?: string }) {
  return (
    <>
      <DayMark className={className} />
      <NightMark className={className} />
    </>
  );
}

/** Flower mark with the Fraunces wordmark. */
export function Logo({ className, light, compact }: { className?: string; light?: boolean; compact?: boolean }) {
  return (
    <span className={clsx("inline-flex items-center gap-2", className)}>
      <LogoMark />
      <span className={clsx("font-display text-[21px] leading-none tracking-tight", light ? "text-ink" : "text-violet", compact && "max-sm:sr-only")}>Serona</span>
    </span>
  );
}
