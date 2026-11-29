"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import { Flag, Loader2, Plus, ShieldAlert, Trash2, X } from "lucide-react";
import { flagAction } from "@/app/actions";
import { Label, buttonClass, inputClass } from "@/components/ui";
import { FLAG_REASONS, flagReasonMeta } from "@/lib/flagReasons";
import { range } from "@/lib/format";
import { REQUESTABLE_TYPES, recordTypeLabel } from "@/lib/recordTypes";
import type { FlagReason, RequestItem } from "@/lib/types";

/**
 * Wrong or missing records, in two taps: say what's wrong, then flag. The reason decides whether this is
 * "incorrect" or "need more" and which items to ask for again, so the follow-up is pre-filled for the unit clerk.
 */
export function FlagDialog({ requestId, code, items, gapIds, today }: { requestId: string; code: string; items: RequestItem[]; gapIds: string[]; today: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const [reasonId, setReasonId] = useState<FlagReason | null>(null);
  const [picked, setPicked] = useState<string[]>(gapIds);
  const [extras, setExtras] = useState<{ recordType: string; dateFrom: string; dateTo: string }[]>([]);
  const [detail, setDetail] = useState("");
  const [error, setError] = useState<string | null>(null);

  const reason = flagReasonMeta(reasonId);
  const allIds = items.map((i) => i.id);
  const extrasCount = extras.filter((e) => e.recordType).length;

  const choose = (id: FlagReason) => {
    const meta = flagReasonMeta(id)!;
    setReasonId(id);
    setPicked(meta.scope === "all" || gapIds.length === 0 ? allIds : gapIds);
  };
  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));

  const needsDetail = reasonId === "other";
  const note = !reason ? "" : needsDetail ? detail.trim() : detail.trim() ? `${reason.label}: ${detail.trim()}` : reason.label;
  const canSubmit = Boolean(reason) && (!needsDetail || detail.trim().length > 0) && picked.length + extrasCount > 0;

  const submit = () => {
    if (!reason) return;
    setError(null);
    start(async () => {
      const res = await flagAction(requestId, { type: reason.type, reason: reason.id, itemIds: picked, extraItems: extras.filter((e) => e.recordType), note });
      if (res.ok) router.push(`/requests/${res.id}`);
      else setError(res.error);
    });
  };

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={buttonClass("secondary", "sm")}>
        <Flag className="size-3.5 text-rose-600" /> Wrong or missing?
      </button>
      {open && (
        <div className="animate-fade-in fixed inset-0 z-50 flex items-end justify-center bg-brand-900/45 p-0 sm:items-center sm:p-4" onClick={() => setOpen(false)}>
          <div className="max-h-[92vh] w-full max-w-lg animate-slide-up overflow-y-auto rounded-t-2xl bg-white shadow-2xl sm:rounded-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <div>
                <h2 className="font-semibold text-slate-900">What&apos;s wrong with {code}?</h2>
                <p className="text-sm text-slate-500">Tap one. Serona pre-fills the follow-up for the unit clerk to send.</p>
              </div>
              <button type="button" onClick={() => setOpen(false)} className="rounded p-1 text-slate-400 hover:bg-slate-100" aria-label="Close">
                <X className="size-5" />
              </button>
            </div>

            <div className="space-y-5 px-5 py-4">
              <div className="grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label="What's wrong">
                {FLAG_REASONS.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    role="radio"
                    aria-checked={reasonId === r.id}
                    onClick={() => choose(r.id)}
                    className={clsx(
                      "rounded-lg border px-3 py-2.5 text-left transition duration-150 active:scale-[0.98]",
                      reasonId === r.id ? "border-rose-400 bg-rose-50 ring-2 ring-rose-400/20" : "border-slate-200 hover:border-slate-300 hover:bg-slate-50",
                    )}
                  >
                    <span className="block text-sm font-medium text-slate-900">{r.label}</span>
                    <span className="block text-xs text-slate-500">{r.hint}</span>
                  </button>
                ))}
              </div>

              {reason?.quarantine && (
                <p className="animate-fade-in flex items-start gap-2 rounded-lg bg-rose-50 px-3 py-2.5 text-sm text-rose-800">
                  <ShieldAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
                  These pages will be hidden from the chart right away, so no one reads another patient&apos;s information. The corrected records come back on the follow-up.
                </p>
              )}

              {reason && (
                <div className="animate-fade-in space-y-5">
                  <div>
                    <Label>Ask again for</Label>
                    <div className="space-y-1.5">
                      {items.map((i) => (
                        <label key={i.id} className="flex cursor-pointer items-center gap-3 rounded-lg border border-slate-200 px-3 py-2 transition-colors hover:bg-slate-50">
                          <input type="checkbox" className="size-4 accent-brand-600" checked={picked.includes(i.id)} onChange={() => toggle(i.id)} />
                          <span className="min-w-0 flex-1 text-sm">
                            {recordTypeLabel(i.recordType)} <span className="text-xs text-slate-500">· {range(i.dateFrom, i.dateTo)}</span>
                          </span>
                          {gapIds.includes(i.id) && <span className="text-xs font-medium text-rose-600">gap</span>}
                        </label>
                      ))}
                      {extras.map((e, idx) => (
                        <div key={idx} className="grid grid-cols-[1.3fr_1fr_1fr_auto] gap-1.5">
                          <select className={inputClass} value={e.recordType} onChange={(ev) => setExtras((xs) => xs.map((x, j) => (j === idx ? { ...x, recordType: ev.target.value } : x)))}>
                            <option value="">Record…</option>
                            {REQUESTABLE_TYPES.map((t) => (
                              <option key={t.id} value={t.id}>
                                {t.label}
                              </option>
                            ))}
                          </select>
                          <input type="date" className={inputClass} value={e.dateFrom} onChange={(ev) => setExtras((xs) => xs.map((x, j) => (j === idx ? { ...x, dateFrom: ev.target.value } : x)))} />
                          <input type="date" className={inputClass} value={e.dateTo} onChange={(ev) => setExtras((xs) => xs.map((x, j) => (j === idx ? { ...x, dateTo: ev.target.value } : x)))} />
                          <button type="button" onClick={() => setExtras((xs) => xs.filter((_, j) => j !== idx))} className="px-1 text-slate-400 hover:text-rose-600" aria-label="Remove">
                            <Trash2 className="size-4" />
                          </button>
                        </div>
                      ))}
                      <button
                        type="button"
                        onClick={() => setExtras((xs) => [...xs, { recordType: "", dateFrom: `${Number(today.slice(0, 4)) - 2}${today.slice(4)}`, dateTo: today }])}
                        className="inline-flex items-center gap-1 text-sm font-medium text-brand-700 hover:text-brand-800"
                      >
                        <Plus className="size-4" /> Add something not in the original order
                      </button>
                    </div>
                  </div>

                  <div>
                    <Label htmlFor="flag-note" hint={needsDetail ? undefined : "(optional)"}>
                      {needsDetail ? "What's wrong?" : "Anything the sender should know?"}
                    </Label>
                    <textarea id="flag-note" rows={2} className={inputClass} value={detail} onChange={(e) => setDetail(e.target.value)} placeholder="e.g. Need the CT head report from the March 2025 ED visit, not just the chest film." />
                  </div>
                </div>
              )}
              {error && <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}
            </div>

            <div className="sticky bottom-0 flex justify-end gap-2 border-t border-slate-100 bg-white px-5 py-4">
              <button type="button" onClick={() => setOpen(false)} className={buttonClass("ghost", "md")}>
                Cancel
              </button>
              <button type="button" disabled={pending || !canSubmit} onClick={submit} className={buttonClass("danger", "md")}>
                {pending ? <Loader2 className="size-4 animate-spin" /> : <Flag className="size-4" />} Flag &amp; create follow-up
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
