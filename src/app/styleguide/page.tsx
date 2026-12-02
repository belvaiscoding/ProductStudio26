"use client";

import { useState } from "react";
import { FileStack } from "lucide-react";
import { Aurora } from "@/components/Aurora";
import { Logo } from "@/components/Logo";
import {
  Avatar,
  Badge,
  Button,
  Card,
  CardHeader,
  EmptyState,
  Field,
  FrostPanel,
  HeroStat,
  PageHeader,
  RoleTag,
  RouteLine,
  SheetStack,
  Stamp,
  StatusChip,
  TickNumber,
  VerifiedBadge,
  buttonClass,
  inputClass,
} from "@/components/ui";
import type { RequestStatus } from "@/lib/types";

const TOKENS = [
  "mist",
  "surface",
  "frost-line",
  "ink",
  "ink-muted",
  "violet",
  "rose",
  "periwinkle",
  "filed",
  "waiting",
  "quarantine",
  "aurora-petal",
  "aurora-rose",
  "aurora-lilac",
  "aurora-sky",
  "aurora-shade",
] as const;

const WASHES = ["violet-wash", "rose-wash", "periwinkle-wash", "filed-wash", "waiting-wash", "quarantine-wash", "muted-wash"] as const;

const STATUSES: RequestStatus[] = ["draft", "send_failed", "sent", "opened", "records_sent", "filed"];

const SCALE = [
  { px: 12, label: "Label", className: "text-[12px]" },
  { px: 13, label: "Small", className: "text-[13px]" },
  { px: 14, label: "Body", className: "text-[14px]" },
  { px: 16, label: "Lead", className: "text-[16px]" },
  { px: 20, label: "Subhead", className: "text-[20px]" },
  { px: 28, label: "Title", className: "font-display text-[28px] text-violet" },
  { px: 44, label: "Display", className: "font-display text-[44px] text-violet" },
  { px: 64, label: "Hero", className: "font-display text-[64px] leading-none text-violet" },
];

export default function StyleguidePage() {
  const [tick, setTick] = useState(3);
  const [routeKey, setRouteKey] = useState(0);

  return (
    <div className="min-h-screen bg-mist">
      <header className="sticky top-0 z-20 isolate overflow-hidden border-b border-frost-line">
        <Aurora band className="opacity-90" />
        <div className="frost-panel relative border-0">
          <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4 sm:px-6">
            <Logo />
            <p className="text-label">Dev · Styleguide · not linked in nav</p>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-16 px-4 py-10 sm:px-6">
        <PageHeader
          eyebrow="Serona · Design system"
          title="Calm light over hard data"
          subtitle="Pitch-deck aurora for atmosphere. Sharp frost panels and quiet surfaces for the work."
        />

        <section>
          <h2 className="font-display text-2xl text-violet">Colour tokens</h2>
          <p className="mt-1 font-statement text-sm text-ink">Toggle Day / Night in the user menu on any signed-in page to compare themes.</p>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {TOKENS.map((t) => (
              <div key={t} className="rounded-panel border border-frost-line bg-surface p-3">
                <div className="h-10 rounded-control border border-frost-line" style={{ background: `var(--color-${t})` }} />
                <p className="mt-2 font-mono text-xs text-ink tabular">{t}</p>
              </div>
            ))}
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {WASHES.map((t) => (
              <div key={t} className="rounded-panel border border-frost-line bg-surface p-3">
                <div className="h-8 rounded-control border border-frost-line" style={{ background: `var(--color-${t})` }} />
                <p className="mt-2 font-mono text-xs text-ink-muted tabular">{t}</p>
              </div>
            ))}
          </div>
        </section>

        <section>
          <h2 className="font-display text-2xl text-violet">Type scale</h2>
          <ul className="mt-4 space-y-3 border border-frost-line bg-surface px-5 py-4">
            {SCALE.map((s) => (
              <li key={s.px} className="flex flex-wrap items-baseline gap-4 border-b border-frost-line pb-3 last:border-0 last:pb-0">
                <span className="w-16 font-mono text-xs text-ink-muted tabular">{s.px}px</span>
                <span className="w-20 text-label">{s.label}</span>
                <span className={s.className}>The quick records request</span>
              </li>
            ))}
            <li className="flex flex-wrap items-baseline gap-4 pt-2">
              <span className="w-16 font-mono text-xs text-ink-muted">mono</span>
              <span className="font-mono text-sm tabular">SR-1043 · MR-204318 · 1959-03-14 · 26h</span>
            </li>
            <li className="flex flex-wrap items-baseline gap-4">
              <span className="w-16 font-mono text-xs text-ink-muted">serif</span>
              <span className="font-statement text-base text-ink">Records for Eleanor arrived. Confirm the labels to file them.</span>
            </li>
          </ul>
        </section>

        <section>
          <h2 className="font-display text-2xl text-violet">Primitives</h2>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button variant="primary">Primary</Button>
            <Button variant="secondary">Secondary</Button>
            <Button variant="ghost">Ghost</Button>
            <Button variant="danger">Danger</Button>
            <Button variant="warning">Warning</Button>
            <a href="#top" className={buttonClass("primary", "sm")}>
              Link button
            </a>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <Badge tone="muted">Muted</Badge>
            <Badge tone="violet" dot>
              Violet
            </Badge>
            <Badge tone="rose" dot>
              Rose
            </Badge>
            <Badge tone="periwinkle" dot>
              Periwinkle
            </Badge>
            <Badge tone="filed" dot>
              Filed
            </Badge>
            <Badge tone="waiting" dot>
              Waiting
            </Badge>
            <Badge tone="quarantine" dot>
              Quarantine
            </Badge>
            <VerifiedBadge />
            <RoleTag role="nurse" />
            <Avatar initials="MP" role="nurse" />
          </div>
          <div className="mt-4 max-w-sm">
            <input className={inputClass} placeholder="Input field" aria-label="Sample input" />
          </div>
          <Card className="mt-4">
            <CardHeader title="Card surface" subtitle="Sharp corners, frost-line hairline, almost no shadow." />
            <p className="px-5 py-4 text-sm text-ink">Clinical work sits here on mist, not on the aurora.</p>
          </Card>
        </section>

        <section>
          <h2 className="font-display text-2xl text-violet">RouteLine</h2>
          <p className="mt-1 text-sm text-ink-muted">Replay advances sessionStorage so the fill animates once.</p>
          <button type="button" className={buttonClass("secondary", "sm") + " mt-3"} onClick={() => setRouteKey((k) => k + 1)}>
            Replay route advance
          </button>
          <div key={routeKey} className="mt-4 space-y-6 rounded-panel border border-frost-line bg-surface p-5">
            {STATUSES.map((s) => (
              <div key={s}>
                <div className="mb-2 flex items-center gap-2">
                  <StatusChip status={s} />
                  <span className="font-mono text-xs text-ink-muted">{s}</span>
                </div>
                <RouteLine status={s} size="md" requestId={`sg-${s}-${routeKey}`} />
              </div>
            ))}
          </div>
        </section>

        <section>
          <h2 className="font-display text-2xl text-violet">Signature components</h2>
          <div className="mt-4 grid gap-6 sm:grid-cols-3">
            <HeroStat value={tick} label="Waiting on other hospitals" subline="Longest 26h" />
            <div className="flex items-end gap-4">
              <SheetStack pages={12} />
              <Field label="Request code" value="SR-1043" />
            </div>
            <div className="flex flex-wrap gap-3">
              <Stamp kind="filed" />
              <Stamp kind="quarantined" />
              <Stamp kind="send_failed" />
            </div>
          </div>
          <button type="button" className={buttonClass("secondary", "sm") + " mt-4"} onClick={() => setTick((n) => n + 1)}>
            Tick hero number <TickNumber value={String(tick)} className="ml-1 font-mono" />
          </button>
        </section>

        <section>
          <h2 className="font-display text-2xl text-violet">Aurora + FrostPanel</h2>
          <div className="relative mt-4 min-h-[280px] overflow-hidden rounded-panel">
            <Aurora reveal className="absolute inset-0" />
            <div className="relative z-10 flex min-h-[280px] items-center justify-center p-6">
              <FrostPanel className="max-w-lg px-8 py-8">
                <p className="text-label">The Problem</p>
                <p className="mt-2 font-display text-[44px] leading-none text-violet">24–48 hours</p>
                <p className="mt-3 font-statement text-base text-ink">to get one patient&apos;s records from another hospital. By fax.</p>
              </FrostPanel>
            </div>
          </div>
        </section>

        <section>
          <h2 className="font-display text-2xl text-violet">Empty state</h2>
          <Card className="mt-4">
            <EmptyState icon={<FileStack className="size-10" />} title="No open requests">
              New requests you send will show up here with live status.
            </EmptyState>
          </Card>
        </section>

        <section>
          <h2 className="font-display text-2xl text-violet">Motion</h2>
          <ul className="mt-3 space-y-2 text-sm text-ink">
            <li>
              <span className="font-mono text-ink-muted">--dur-1</span> 120ms · hover / press
            </li>
            <li>
              <span className="font-mono text-ink-muted">--dur-2</span> 220ms · enter / exit
            </li>
            <li>
              <span className="font-mono text-ink-muted">--dur-3</span> 420ms · page / aurora reveal / route fill
            </li>
            <li>Aurora idle drift 30–60s · static under prefers-reduced-motion</li>
            <li>Stamp lands at −3° · TickNumber rolls · RouteLine pulse on advance</li>
          </ul>
          <div className="mt-4 flex flex-wrap gap-3">
            <span className="animate-fade-up rounded-panel border border-frost-line bg-surface px-3 py-2 text-sm">fade-up</span>
            <span className="animate-pop-in rounded-panel border border-frost-line bg-surface px-3 py-2 text-sm">pop-in</span>
            <span className="skeleton h-10 w-40" />
          </div>
        </section>
      </main>
    </div>
  );
}
