"use client";

import { useEffect, useState, useTransition } from "react";
import { usePathname } from "next/navigation";
import clsx from "clsx";
import { Clock3, ExternalLink, FlaskConical, RotateCcw, X, Zap } from "lucide-react";
import {
  demoArmFailure,
  demoFastForward,
  demoReset,
  demoResetClock,
  demoSetWindows,
  demoSimulateFailure,
  demoSimulateOpen,
  demoSimulateRecords,
} from "@/app/actions";
import { useDemoNow } from "@/components/clock";
import { StatusChip } from "@/components/ui";
import { duration, weekdayTime } from "@/lib/format";
import type { RequestStatus } from "@/lib/types";

export interface DemoRequestOption {
  id: string;
  code: string;
  status: RequestStatus;
  patient: string;
  facility: string;
  token: string;
}

export function DemoControls({
  requests,
  offset,
  serverNow,
  windows,
  failArmed,
}: {
  requests: DemoRequestOption[];
  offset: number;
  serverNow: number;
  windows: { openWindowHours: number; responseWindowHours: number };
  failArmed: boolean;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const routeId = pathname.match(/^\/requests\/([^/]+)/)?.[1];
  const [selected, setSelected] = useState<string>(routeId ?? requests[0]?.id ?? "");
  const t = useDemoNow(5_000) ?? serverNow;

  useEffect(() => {
    if (routeId && requests.some((r) => r.id === routeId)) setSelected(routeId);
  }, [routeId, requests]);

  const req = requests.find((r) => r.id === selected);
  const act = (fn: () => Promise<unknown>) => start(async () => void (await fn()));
  const canOpen = req && (req.status === "sent" || req.status === "send_failed");
  const canFail = req && (req.status === "sent" || req.status === "draft");
  const canSend = req && (req.status === "sent" || req.status === "opened" || req.status === "send_failed");

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={clsx(
          "fixed bottom-5 right-5 z-40 inline-flex h-11 items-center gap-2 rounded-full border border-frost-line bg-surface px-4 text-sm font-medium text-ink shadow-lift hover:bg-muted-wash",
          open && "hidden",
        )}
      >
        <FlaskConical className="size-4 text-violet" aria-hidden /> Demo controls
        {offset > 0 && (
          <span className="rounded-full bg-waiting-wash px-1.5 text-[11px] font-semibold text-waiting">+{duration(offset)}</span>
        )}
      </button>

      {open && (
        <aside className="animate-slide-up fixed bottom-5 right-5 z-40 w-[22rem] max-w-[calc(100vw-2.5rem)] overflow-hidden rounded-panel border border-frost-line bg-surface text-ink shadow-lift">
          <div className="flex items-center justify-between border-b border-frost-line px-4 py-3">
            <p className="flex items-center gap-2 text-sm font-semibold">
              <FlaskConical className="size-4 text-violet" aria-hidden /> Demo controls
            </p>
            <button type="button" onClick={() => setOpen(false)} className="rounded-control p-1 text-ink-muted hover:bg-muted-wash hover:text-ink" aria-label="Close demo controls">
              <X className="size-4" />
            </button>
          </div>

          <div className={clsx("max-h-[70vh] space-y-4 overflow-y-auto px-4 py-4 text-sm", pending && "pointer-events-none opacity-60")}>
            <section>
              <p className="mb-2 flex items-center justify-between text-xs font-medium text-ink-muted">
                <span className="flex items-center gap-1.5">
                  <Clock3 className="size-3.5" /> Demo clock
                </span>
                {offset > 0 && <span className="text-waiting">+{duration(offset)} ahead</span>}
              </p>
              <p className="mb-2 font-mono font-medium tabular" suppressHydrationWarning>
                {weekdayTime(t)}
              </p>
              <div className="grid grid-cols-4 gap-1.5">
                {[1, 4, 12, 24].map((h) => (
                  <button
                    key={h}
                    type="button"
                    onClick={() => act(() => demoFastForward(h))}
                    className="rounded-control border border-frost-line bg-muted-wash py-1.5 font-medium text-ink hover:border-violet hover:bg-violet-wash"
                  >
                    +{h}h
                  </button>
                ))}
              </div>
              {offset > 0 && (
                <button type="button" onClick={() => act(() => demoResetClock())} className="mt-1.5 text-xs text-ink-muted hover:text-ink">
                  Back to real time
                </button>
              )}
            </section>

            <section>
              <p className="mb-2 text-xs font-medium text-ink-muted">Escalation rule</p>
              <div className="grid grid-cols-2 gap-2">
                <label className="text-xs text-ink-muted">
                  Remind if not opened in
                  <select
                    value={windows.openWindowHours}
                    onChange={(e) => act(() => demoSetWindows(Number(e.target.value), windows.responseWindowHours))}
                    className="mt-1 block w-full rounded-control border border-frost-line bg-surface px-2 py-1.5 text-sm text-ink"
                  >
                    {[1, 2, 4, 8, 12].map((h) => (
                      <option key={h} value={h}>
                        {h} hours
                      </option>
                    ))}
                  </select>
                </label>
                <label className="text-xs text-ink-muted">
                  Follow up if no records in
                  <select
                    value={windows.responseWindowHours}
                    onChange={(e) => act(() => demoSetWindows(windows.openWindowHours, Number(e.target.value)))}
                    className="mt-1 block w-full rounded-control border border-frost-line bg-surface px-2 py-1.5 text-sm text-ink"
                  >
                    {[4, 12, 24, 48].map((h) => (
                      <option key={h} value={h}>
                        {h} hours
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </section>

            <section>
              <p className="mb-2 text-xs font-medium text-ink-muted">Simulate the other hospital</p>
              <select
                value={selected}
                onChange={(e) => setSelected(e.target.value)}
                className="mb-2 block w-full rounded-control border border-frost-line bg-surface px-2 py-1.5 text-sm text-ink"
              >
                {requests.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.code} · {r.patient} · {r.facility}
                  </option>
                ))}
              </select>
              {req && (
                <div className="mb-2.5 flex items-center gap-2 text-xs text-ink-muted">
                  Current status <StatusChip status={req.status} />
                </div>
              )}
              <div className="grid gap-1.5">
                <DemoButton disabled={!canOpen} onClick={() => act(() => demoSimulateOpen(selected))}>
                  HSP2 opens the request
                </DemoButton>
                <DemoButton disabled={!canFail} onClick={() => act(() => demoSimulateFailure(selected))}>
                  Delivery fails (bounce)
                </DemoButton>
                <div className="grid grid-cols-2 gap-1.5">
                  <DemoButton disabled={!canSend} onClick={() => act(() => demoSimulateRecords(selected, "compiled"))}>
                    Sends paper-chart scan
                  </DemoButton>
                  <DemoButton disabled={!canSend} onClick={() => act(() => demoSimulateRecords(selected, "electronic"))}>
                    Sends electronic files
                  </DemoButton>
                </div>
                {req && (
                  <a
                    href={`/r/${req.token}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center justify-center gap-1.5 rounded-control border border-frost-line py-2 text-xs font-medium text-ink hover:border-violet hover:text-violet"
                  >
                    Open HSP2&apos;s secure link <ExternalLink className="size-3.5" />
                  </a>
                )}
              </div>
            </section>

            <section className="space-y-2 border-t border-frost-line pt-4">
              <label className="flex cursor-pointer items-center justify-between gap-3">
                <span>
                  <span className="flex items-center gap-1.5 font-medium">
                    <Zap className="size-3.5 text-rose" /> Fail the next send
                  </span>
                  <span className="block text-xs text-ink-muted">Show a bounce on the next new request or resend</span>
                </span>
                <input
                  type="checkbox"
                  checked={failArmed}
                  onChange={(e) => act(() => demoArmFailure(e.target.checked))}
                  className="size-4 accent-violet"
                />
              </label>
              <button
                type="button"
                onClick={() => confirm("Reset all demo data back to the starting scenario?") && act(() => demoReset())}
                className="inline-flex items-center gap-1.5 text-xs text-ink-muted hover:text-ink"
              >
                <RotateCcw className="size-3.5" /> Reset demo data
              </button>
            </section>
          </div>
        </aside>
      )}
    </>
  );
}

function DemoButton({ children, disabled, onClick }: { children: React.ReactNode; disabled?: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="rounded-control border border-frost-line bg-muted-wash px-3 py-2 text-left text-xs font-medium text-ink hover:border-violet hover:bg-violet-wash disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:border-frost-line disabled:hover:bg-muted-wash"
    >
      {children}
    </button>
  );
}
