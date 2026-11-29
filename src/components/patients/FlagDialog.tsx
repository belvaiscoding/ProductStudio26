"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import { Flag, Loader2, Plus, Trash2, X } from "lucide-react";
import { flagAction } from "@/app/actions";
import { Label, buttonClass, inputClass } from "@/components/ui";
import { range } from "@/lib/format";
import { REQUESTABLE_TYPES, recordTypeLabel } from "@/lib/recordTypes";
import type { FlagType, RequestItem } from "@/lib/types";

/** Clinician marks a received set as incorrect / incomplete; creates a pre-filled follow-up request. */
export function FlagDialog({ requestId, code, items, gapIds, today }: { requestId: string; code: string; items: RequestItem[]; gapIds: string[]; today: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const [type, setType] = useState<FlagType>("need_more");
  const [picked, setPicked] = useState<string[]>(gapIds);
  const [extras, setExtras] = useState<{ recordType: string; dateFrom: string; dateTo: string }[]>([]);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);

  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  const submit = () => {
    setError(null);
    start(async () => {
      const res = await flagAction(requestId, { type, itemIds: picked, extraItems: extras.filter((e) => e.recordType), note });
      if (res.ok) router.push(`/requests/${res.id}`);
      else setError(res.error);
    });
  };

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={buttonClass("secondary", "sm")}>
        <Flag className="size-3.5 text-rose-600" /> Flag records
      </button>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 p-0 sm:items-center sm:p-4" onClick={() => setOpen(false)}>
          <div className="max-h-[92vh] w-full max-w-lg animate-slide-up overflow-y-auto rounded-t-2xl bg-white shadow-2xl sm:rounded-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <div>
                <h2 className="font-semibold text-slate-900">Flag records from {code}</h2>
                <p className="text-sm text-slate-500">Creates a follow-up request, pre-filled, for the unit clerk to send.</p>
              </div>
              <button type="button" onClick={() => setOpen(false)} className="rounded p-1 text-slate-400 hover:bg-slate-100" aria-label="Close">
                <X className="size-5" />
              </button>
            </div>
            <div className="space-y-5 px-5 py-4">
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    ["need_more", "Need more", "Something is missing"],
                    ["incorrect", "Incorrect", "Wrong patient, dates or documents"],
                  ] as const
                ).map(([value, title, sub]) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setType(value)}
                    className={clsx("rounded-lg border px-3 py-2.5 text-left", type === value ? "border-rose-400 bg-rose-50 ring-2 ring-rose-400/20" : "border-slate-200 hover:bg-slate-50")}
                  >
                    <span className="block text-sm font-medium text-slate-900">{title}</span>
                    <span className="block text-xs text-slate-500">{sub}</span>
                  </button>
                ))}
              </div>

              <div>
                <Label>Ask again for</Label>
                <div className="space-y-1.5">
                  {items.map((i) => (
                    <label key={i.id} className="flex cursor-pointer items-center gap-3 rounded-lg border border-slate-200 px-3 py-2 hover:bg-slate-50">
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
                <Label htmlFor="flag-note">What&apos;s missing or wrong?</Label>
                <textarea id="flag-note" rows={3} className={inputClass} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Need the CT head report from the March 2025 ED visit, not just the chest film." />
              </div>
              {error && <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}
            </div>
            <div className="flex justify-end gap-2 border-t border-slate-100 px-5 py-4">
              <button type="button" onClick={() => setOpen(false)} className={buttonClass("ghost", "md")}>
                Cancel
              </button>
              <button type="button" disabled={pending || !note.trim() || picked.length + extras.filter((e) => e.recordType).length === 0} onClick={submit} className={buttonClass("danger", "md")}>
                {pending ? <Loader2 className="size-4 animate-spin" /> : <Flag className="size-4" />} Flag &amp; create follow-up
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
