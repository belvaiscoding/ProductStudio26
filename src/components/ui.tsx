"use client";

import Link from "next/link";
import clsx from "clsx";
import { BadgeCheck } from "lucide-react";
import { useEffect, useRef, useState, type ComponentProps, type CSSProperties, type ReactNode } from "react";
import { Aurora } from "@/components/Aurora";
import { STATUS_META, type Tone } from "@/lib/status";
import type { RequestStatus, Role } from "@/lib/types";

export function Card({ className, ...props }: ComponentProps<"div">) {
  return <div className={clsx("rounded-panel border border-frost-line bg-surface", className)} {...props} />;
}

export function CardHeader({ title, subtitle, action, className }: { title: ReactNode; subtitle?: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={clsx("flex items-start justify-between gap-4 border-b border-frost-line px-5 py-4", className)}>
      <div className="min-w-0">
        <h2 className="text-[15px] font-medium text-ink">{title}</h2>
        {subtitle && <p className="mt-0.5 font-statement text-sm text-ink-muted">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger" | "warning" | "accent";

const BUTTON_STYLES: Record<ButtonVariant, string> = {
  primary: "bg-violet text-surface hover:opacity-90 disabled:opacity-50",
  accent: "bg-violet text-surface hover:opacity-90 disabled:opacity-50",
  secondary: "bg-surface text-ink border border-frost-line hover:bg-muted-wash disabled:text-ink-muted",
  ghost: "text-ink-muted hover:bg-muted-wash hover:text-ink disabled:opacity-40",
  danger: "bg-rose text-surface hover:opacity-90 disabled:opacity-50",
  warning: "bg-waiting text-surface hover:opacity-90 disabled:opacity-50",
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

export function Button({ variant = "primary", size = "md", className, ...props }: ComponentProps<"button"> & { variant?: ButtonVariant; size?: "sm" | "md" | "lg" }) {
  return <button className={clsx(buttonClass(variant, size), className)} {...props} />;
}

export function ButtonLink({ variant = "primary", size = "md", className, ...props }: ComponentProps<typeof Link> & { variant?: ButtonVariant; size?: "sm" | "md" | "lg" }) {
  return <Link className={clsx(buttonClass(variant, size), className)} {...props} />;
}

const TONES: Record<Tone, string> = {
  muted: "bg-muted-wash text-ink-muted ring-frost-line",
  rose: "bg-rose-wash text-rose ring-rose/30",
  periwinkle: "bg-periwinkle-wash text-periwinkle ring-periwinkle/30",
  violet: "bg-violet-wash text-violet ring-violet/30",
  waiting: "bg-waiting-wash text-waiting ring-waiting/30",
  filed: "bg-filed-wash text-filed ring-filed/30",
  quarantine: "bg-quarantine-wash text-quarantine ring-quarantine/30",
};

const DOTS: Record<Tone, string> = {
  muted: "bg-ink-muted",
  rose: "bg-rose",
  periwinkle: "bg-periwinkle",
  violet: "bg-violet",
  waiting: "bg-waiting",
  filed: "bg-filed",
  quarantine: "bg-quarantine",
};

export function Badge({ tone = "muted", children, className, dot }: { tone?: Tone; children: ReactNode; className?: string; dot?: boolean }) {
  return (
    <span className={clsx("inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset", TONES[tone], className)}>
      {dot && <span className={clsx("size-1.5 rounded-full", DOTS[tone])} />}
      {children}
    </span>
  );
}

export function StatusChip({ status, className }: { status: RequestStatus; className?: string }) {
  const meta = STATUS_META[status];
  return (
    <Badge tone={meta.tone} dot className={className}>
      {meta.label}
    </Badge>
  );
}

export function VerifiedBadge({ label = "Verified", className }: { label?: string; className?: string }) {
  return (
    <span className={clsx("inline-flex items-center gap-1 text-xs font-medium text-violet", className)}>
      <BadgeCheck className="size-3.5" aria-hidden />
      {label}
    </span>
  );
}

const ROLE_LABEL: Record<Role, string> = { uc: "Unit clerk", nurse: "Nurse", doctor: "Doctor" };
const ROLE_COLOR: Record<Role, string> = {
  uc: "bg-periwinkle-wash text-periwinkle",
  nurse: "bg-violet-wash text-violet",
  doctor: "bg-violet-wash text-violet",
};

export function roleLabel(role: Role) {
  return ROLE_LABEL[role];
}

export function Avatar({ initials, role, size = "md" }: { initials: string; role: Role; size?: "sm" | "md" }) {
  return (
    <span className={clsx("inline-flex shrink-0 items-center justify-center rounded-full font-semibold", ROLE_COLOR[role], size === "sm" ? "size-7 text-[11px]" : "size-9 text-xs")}>
      {initials}
    </span>
  );
}

export function RoleTag({ role }: { role: Role }) {
  return <span className={clsx("rounded-control px-1.5 py-0.5 text-[11px] font-medium", ROLE_COLOR[role])}>{ROLE_LABEL[role]}</span>;
}

export function PageHeader({ eyebrow, title, subtitle, actions }: { eyebrow?: ReactNode; title: ReactNode; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4 pt-2">
      <div className="min-w-0 max-w-3xl">
        {eyebrow && <div className="text-label mb-2">{eyebrow}</div>}
        <h1 className="font-display text-[28px] leading-tight tracking-tight text-violet sm:text-[44px]">{title}</h1>
        {subtitle && <div className="mt-2 max-w-2xl font-statement text-base text-ink sm:text-lg">{subtitle}</div>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function EmptyState({ icon, title, children }: { icon?: ReactNode; title: string; children?: ReactNode }) {
  return (
    <div className="relative overflow-hidden px-6 py-14 text-center">
      <Aurora reveal className="absolute inset-0 opacity-45" />
      <div className="relative z-10 mx-auto max-w-md">
        {icon && <div className="mb-3 text-ink-muted">{icon}</div>}
        <p className="font-display text-2xl text-violet">{title}</p>
        {children && <div className="mt-2 font-statement text-sm text-ink-muted">{children}</div>}
      </div>
    </div>
  );
}

export function Label({ children, htmlFor, hint }: { children: ReactNode; htmlFor?: string; hint?: ReactNode }) {
  return (
    <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-medium text-ink">
      {children}
      {hint && <span className="ml-1 font-normal text-ink-muted">{hint}</span>}
    </label>
  );
}

export const inputClass =
  "block w-full rounded-control border border-frost-line bg-surface px-3 py-2 text-sm text-ink placeholder:text-ink-muted focus:border-violet focus:outline-none focus:ring-2 focus:ring-violet/20 disabled:bg-muted-wash";

/* ---------- Signature components ---------- */

export function FrostPanel({ className, children, ...props }: ComponentProps<"div">) {
  return (
    <div className={clsx("frost-panel", className)} {...props}>
      {children}
    </div>
  );
}

export function HeroStat({ value, label, subline, className }: { value: ReactNode; label: string; subline?: ReactNode; className?: string }) {
  return (
    <div className={clsx("min-w-0", className)}>
      <p className="font-display text-[44px] leading-none tracking-tight text-violet tabular sm:text-[64px]">
        {typeof value === "number" || typeof value === "string" ? <TickNumber value={String(value)} /> : value}
      </p>
      <p className="text-label mt-2">{label}</p>
      {subline && <p className="mt-1 font-statement text-sm text-ink">{subline}</p>}
    </div>
  );
}

/** Small sans label above a mono value — metadata column pattern. */
export function Field({ label, value, className }: { label: string; value: ReactNode; className?: string }) {
  return (
    <div className={clsx("min-w-0", className)}>
      <p className="text-label">{label}</p>
      <p className="mt-0.5 font-mono text-sm text-ink tabular">{value}</p>
    </div>
  );
}

export function SheetStack({ pages = 1, className }: { pages?: number; className?: string }) {
  const sheets = Math.min(3, Math.max(1, pages > 1 ? 3 : 1));
  return (
    <div className={clsx("relative h-10 w-8", className)} aria-hidden>
      {Array.from({ length: sheets }).map((_, i) => (
        <span
          key={i}
          className="absolute inset-x-0 top-0 h-9 border border-frost-line bg-surface"
          style={{ transform: `translate(${i * 2}px, ${i * 2}px)`, zIndex: sheets - i }}
        />
      ))}
      <span className="absolute inset-0 z-10 flex items-center justify-center font-mono text-[10px] text-ink-muted tabular">{pages}</span>
    </div>
  );
}

export function Stamp({ kind }: { kind: "filed" | "quarantined" | "send_failed" }) {
  const meta = {
    filed: { label: "FILED", tone: "text-filed border-filed" },
    quarantined: { label: "QUARANTINED", tone: "text-quarantine border-quarantine" },
    send_failed: { label: "SEND FAILED", tone: "text-rose border-rose" },
  }[kind];
  return (
    <span className={clsx("animate-stamp inline-flex border px-2.5 py-1 font-mono text-[11px] font-medium tracking-[0.12em] uppercase", meta.tone)} aria-label={meta.label}>
      {meta.label}
    </span>
  );
}

/** Digits that roll vertically when the value changes. */
export function TickNumber({ value, className }: { value: string; className?: string }) {
  const [display, setDisplay] = useState(value);
  const [bump, setBump] = useState(false);
  const prev = useRef(value);

  useEffect(() => {
    if (prev.current === value) return;
    prev.current = value;
    setBump(true);
    setDisplay(value);
    const t = window.setTimeout(() => setBump(false), 220);
    return () => window.clearTimeout(t);
  }, [value]);

  return (
    <span className={clsx("inline-block overflow-hidden tabular", className)}>
      <span key={display} className={clsx("inline-block", bump && "animate-tick")}>
        {display}
      </span>
    </span>
  );
}

const ROUTE_STEPS = [
  { key: "sent", label: "Sent" },
  { key: "opened", label: "Opened" },
  { key: "records_sent", label: "Records sent" },
  { key: "filed", label: "Filed" },
] as const;

/**
 * Request lifecycle as a thin line with station dots.
 * Completed stroke uses the aurora gradient; the current station is violet.
 */
export function RouteLine({ status, size = "md", className, requestId }: { status: RequestStatus; size?: "sm" | "md" | "lg"; className?: string; requestId?: string }) {
  const order = ["sent", "opened", "records_sent", "filed"] as const;
  const failed = status === "send_failed";
  const reached = status === "draft" || failed ? -1 : order.indexOf(status as (typeof order)[number]);
  const [animateFrom, setAnimateFrom] = useState<number | null>(null);

  useEffect(() => {
    if (!requestId || reached < 0) return;
    try {
      const key = `serona_route_${requestId}`;
      const prev = sessionStorage.getItem(key);
      const prevN = prev == null ? null : Number(prev);
      if (prevN != null && !Number.isNaN(prevN) && prevN < reached) setAnimateFrom(prevN);
      sessionStorage.setItem(key, String(reached));
    } catch {
      /* private mode */
    }
  }, [requestId, reached]);

  const progress = failed ? 0 : Math.max(0, reached) / (order.length - 1);
  const stroke = size === "sm" ? 1.5 : 2;
  const height = size === "sm" ? 28 : size === "lg" ? 56 : 40;
  const gradId = `route-aurora-${size}-${requestId ?? "x"}`;

  return (
    <div className={clsx("w-full", className)} style={{ "--i": 0 } as CSSProperties}>
      <svg viewBox="0 0 320 40" className="w-full" style={{ height }} role="img" aria-label={`Status: ${STATUS_META[status].label}`}>
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="var(--color-aurora-petal)" />
            <stop offset="0.5" stopColor="var(--color-aurora-lilac)" />
            <stop offset="1" stopColor="var(--color-aurora-sky)" />
          </linearGradient>
        </defs>
        <line x1="16" y1="16" x2="304" y2="16" stroke="var(--color-frost-line)" strokeWidth={stroke} />
        <line
          x1="16"
          y1="16"
          x2={16 + progress * 288}
          y2="16"
          stroke={`url(#${gradId})`}
          strokeWidth={stroke}
          strokeLinecap="round"
          style={
            animateFrom != null
              ? {
                  strokeDasharray: 288,
                  strokeDashoffset: 288 * (1 - progress),
                  transition: `stroke-dashoffset var(--dur-3) var(--ease-out)`,
                }
              : undefined
          }
        />
        {ROUTE_STEPS.map((step, i) => {
          const x = 16 + (i / (ROUTE_STEPS.length - 1)) * 288;
          const done = i <= reached;
          const current = i === reached;
          return (
            <g key={step.key}>
              <circle
                cx={x}
                cy={16}
                r={current ? 5 : 3.5}
                fill={failed && i === 0 ? "var(--color-rose)" : done ? "var(--color-violet)" : "var(--color-surface)"}
                stroke={failed && i === 0 ? "var(--color-rose)" : done ? "var(--color-violet)" : "var(--color-frost-line)"}
                strokeWidth={1.5}
                className={current && animateFrom != null ? "animate-route-pulse" : undefined}
              />
              {size !== "sm" && (
                <text x={x} y={34} textAnchor="middle" className="fill-ink-muted" style={{ fontSize: size === "lg" ? 9 : 8, fontFamily: "var(--font-sans)" }}>
                  {failed && i === 0 ? "Failed" : step.label}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
