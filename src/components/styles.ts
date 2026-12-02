import clsx from "clsx";

/** Plain class helpers. No "use client" here so server components can use them too. */
export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger" | "warning" | "accent";

const BUTTON_STYLES: Record<ButtonVariant, string> = {
  primary: "bg-violet-solid text-on-solid hover:opacity-90 disabled:opacity-50",
  accent: "bg-violet-solid text-on-solid hover:opacity-90 disabled:opacity-50",
  secondary: "bg-surface text-ink border border-frost-line hover:bg-muted-wash disabled:text-ink-muted",
  ghost: "text-ink-muted hover:bg-muted-wash hover:text-ink disabled:opacity-40",
  danger: "bg-rose-solid text-on-solid hover:opacity-90 disabled:opacity-50",
  warning: "bg-waiting-solid text-on-solid hover:opacity-90 disabled:opacity-50",
};

export function buttonClass(variant: ButtonVariant = "primary", size: "sm" | "md" | "lg" = "md") {
  return clsx(
    "pressable inline-flex items-center justify-center gap-2 rounded-control font-medium transition-[transform,opacity,background-color,color] duration-[var(--dur-1)] disabled:cursor-not-allowed whitespace-nowrap",
    size === "sm" && "h-8 px-3 text-sm",
    size === "md" && "h-10 px-4 text-sm",
    size === "lg" && "h-12 px-5 text-[15px]",
    BUTTON_STYLES[variant],
  );
}

export const inputClass =
  "block w-full rounded-control border border-frost-line bg-surface px-3 py-2 text-sm text-ink placeholder:text-ink-muted focus:border-violet focus:outline-none focus:ring-2 focus:ring-violet/20 disabled:bg-muted-wash";
