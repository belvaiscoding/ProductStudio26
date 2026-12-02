"use client";

import { useState, useTransition } from "react";
import clsx from "clsx";
import { CheckCircle2, Clock, Loader2, Lock, Send } from "lucide-react";
import { requestAccessAction } from "@/app/actions";
import { Aurora } from "@/components/Aurora";
import { Avatar, ButtonLink, FrostPanel, RoleTag, buttonClass, inputClass } from "@/components/ui";
import { ACCESS_REASONS } from "@/lib/accessReasons";
import type { User } from "@/lib/types";

export type GateState = { kind: "none" } | { kind: "pending"; when: string } | { kind: "denied"; by: string; when: string };

/**
 * Shown when you're not on this patient's care team. Instead of a dead end, you ask to join in two taps:
 * pick why, send. Everyone on the team is notified and any one of them can approve.
 */
export function Locked({ patientId, patientLabel, dobLabel, team, state }: { patientId: string; patientLabel: string; dobLabel: string; team: User[]; state: GateState }) {
  const [reason, setReason] = useState<string>("");
  const [note, setNote] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const waiting = sent || state.kind === "pending";

  const send = () => {
    setError(null);
    start(async () => {
      const res = await requestAccessAction(patientId, ACCESS_REASONS.find((r) => r.id === reason)?.label ?? reason, note);
      if (res.ok) setSent(true);
      else setError(res.error);
    });
  };

  return (
    <div className="relative mx-auto mt-6 max-w-lg overflow-hidden sm:mt-10">
      <Aurora reveal className="absolute inset-0 rounded-panel" />
      <FrostPanel className="relative overflow-hidden">
        <div className="px-6 pb-5 pt-7 text-center">
          <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-violet-wash text-violet">
            <Lock className="size-5" aria-hidden />
          </span>
          <h1 className="mt-4 font-display text-2xl text-violet">{patientLabel}</h1>
          <p className="font-mono text-sm text-ink-muted tabular">Born {dobLabel}</p>
          <p className="mt-3 font-statement text-sm text-ink">You&apos;re not on this patient&apos;s care team yet. Records are only visible to the team.</p>
        </div>

        <div className="border-t border-frost-line px-6 py-4">
          <p className="text-label mb-2.5">Care team · can approve you</p>
          <ul className="space-y-2">
            {team.map((u) => (
              <li key={u.id} className="flex items-center gap-2.5">
                <Avatar initials={u.initials} role={u.role} size="sm" />
                <span className="min-w-0 flex-1 truncate text-sm text-ink">{u.name}</span>
                <RoleTag role={u.role} />
              </li>
            ))}
          </ul>
        </div>

        <div className="border-t border-frost-line px-6 py-5">
          {waiting ? (
            <div className="animate-pop-in flex items-start gap-3 rounded-panel bg-waiting-wash px-4 py-3 text-sm text-ink">
              <Clock className="mt-0.5 size-4 shrink-0 text-waiting" aria-hidden />
              <div>
                <p className="font-medium">Request sent{state.kind === "pending" ? ` ${state.when}` : ""}</p>
                <p className="mt-0.5 text-ink-muted">The team has been notified. You&apos;ll get an alert the moment someone approves.</p>
              </div>
            </div>
          ) : (
            <>
              {state.kind === "denied" && (
                <p className="mb-4 rounded-panel bg-rose-wash px-3 py-2 text-sm text-rose">
                  {state.by} declined your last request {state.when}. You can send a new one with more detail.
                </p>
              )}
              <p className="mb-2 text-sm font-medium text-ink">Why do you need access?</p>
              <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Reason for access">
                {ACCESS_REASONS.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    role="radio"
                    aria-checked={reason === r.id}
                    data-selected={reason === r.id}
                    onClick={() => setReason(r.id)}
                    className={clsx(
                      "chip-fill pressable rounded-full border px-3.5 py-2 text-sm transition duration-[var(--dur-1)]",
                      reason === r.id ? "border-violet text-surface" : "border-frost-line bg-surface text-ink hover:border-violet hover:bg-violet-wash",
                    )}
                  >
                    <span>{r.label}</span>
                  </button>
                ))}
              </div>
              <input className={clsx(inputClass, "mt-3")} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Add a note (optional)" aria-label="Note for the care team" />
              {error && <p className="mt-3 rounded-panel bg-rose-wash px-3 py-2 text-sm text-rose">{error}</p>}
              <button type="button" disabled={pending || !reason || (reason === "other" && !note.trim())} onClick={send} className={clsx(buttonClass("primary", "lg"), "mt-4 w-full")}>
                {pending ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />} Request access
              </button>
            </>
          )}
          <ButtonLink href="/patients" variant="ghost" className="mt-3 w-full">
            Back to search
          </ButtonLink>
          {waiting && (
            <p className="mt-2 flex items-center justify-center gap-1.5 text-xs text-ink-muted">
              <CheckCircle2 className="size-3.5" aria-hidden /> You can keep working. Nothing else is needed from you.
            </p>
          )}
        </div>
      </FrostPanel>
    </div>
  );
}
