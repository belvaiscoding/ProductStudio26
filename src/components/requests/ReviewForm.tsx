"use client";

import { useMemo, useState, useTransition } from "react";
import clsx from "clsx";
import { AlertCircle, Check, CheckCircle2, CircleDashed, FileStack, Loader2, Sparkles } from "lucide-react";
import { fileRecordsAction } from "@/app/actions";
import { DocPreview } from "@/components/DocPreview";
import { Badge, Card, CardHeader, buttonClass, inputClass } from "@/components/ui";
import { inRange, matchItem } from "@/lib/coverage";
import { range } from "@/lib/format";
import { RECORD_TYPES, recordTypeLabel } from "@/lib/recordTypes";
import type { RequestItem, Segment, StoredDocument } from "@/lib/types";

interface Draft {
  recordType: string;
  documentDate: string;
  confirmed: boolean;
}

export function ReviewForm({ requestId, items, segments, docs }: { requestId: string; items: RequestItem[]; segments: Segment[]; docs: StoredDocument[] }) {
  const [pending, start] = useTransition();
  const [active, setActive] = useState(segments[0]?.id);
  const [drafts, setDrafts] = useState<Record<string, Draft>>(() =>
    Object.fromEntries(segments.map((s) => [s.id, { recordType: s.recordType || s.suggestedType, documentDate: s.documentDate ?? s.suggestedDate ?? "", confirmed: false }])),
  );
  const docById = useMemo(() => new Map(docs.map((d) => [d.id, d])), [docs]);
  const set = (id: string, patch: Partial<Draft>) => setDrafts((d) => ({ ...d, [id]: { ...d[id], ...patch } }));

  const checklist = useMemo(
    () =>
      items.map((item) => {
        const hits = segments.filter((s) => {
          const d = drafts[s.id];
          return matchItem(items, d.recordType, d.documentDate || null)?.id === item.id;
        });
        const fits = hits.some((s) => inRange(drafts[s.id].documentDate || null, item));
        return { item, status: fits ? "received" : hits.length ? "out_of_range" : "missing" };
      }),
    [items, segments, drafts],
  );
  const confirmedCount = segments.filter((s) => drafts[s.id].confirmed).length;
  const activeSeg = segments.find((s) => s.id === active);
  const activeDoc = activeSeg ? docById.get(activeSeg.documentId) : undefined;

  const file = () =>
    start(() =>
      fileRecordsAction(
        requestId,
        segments.map((s) => ({ segmentId: s.id, recordType: drafts[s.id].recordType, documentDate: drafts[s.id].documentDate || null })),
      ),
    );

  if (segments.length === 0) return <p className="text-sm text-slate-500">Nothing to review.</p>;

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <div className="space-y-3">
        {segments.map((s) => {
          const d = drafts[s.id];
          const doc = docById.get(s.documentId)!;
          const changed = d.recordType !== s.suggestedType;
          const low = s.confidence < 0.6;
          return (
            <Card
              key={s.id}
              onClick={() => setActive(s.id)}
              className={clsx("cursor-pointer p-4 transition", active === s.id ? "ring-2 ring-brand-500" : "hover:border-slate-300", d.confirmed && "bg-emerald-50/30")}
            >
              <div className="mb-3 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-xs text-slate-500">
                    {doc.filename}
                    {doc.pageCount > 1 && (s.pageEnd > s.pageStart ? ` · pages ${s.pageStart}–${s.pageEnd} of ${doc.pageCount}` : ` · page ${s.pageStart} of ${doc.pageCount}`)}
                  </p>
                  <p className="mt-1 flex flex-wrap items-center gap-1.5 text-sm">
                    <Sparkles className="size-3.5 text-brand-600" />
                    <span className="text-slate-500">Suggested</span>
                    <span className="font-medium text-slate-800">{recordTypeLabel(s.suggestedType)}</span>
                    <Badge tone={low ? "amber" : "emerald"}>{Math.round(s.confidence * 100)}% sure</Badge>
                  </p>
                  {s.rationale && <p className="mt-0.5 text-xs text-slate-400">{s.rationale}</p>}
                </div>
                {low && !d.confirmed && (
                  <span className="flex shrink-0 items-center gap-1 text-xs font-medium text-amber-700">
                    <AlertCircle className="size-3.5" /> Check this one
                  </span>
                )}
              </div>
              <div className="grid gap-2 sm:grid-cols-[1.4fr_1fr_auto]" onClick={(e) => e.stopPropagation()}>
                <select
                  aria-label="Document type"
                  className={clsx(inputClass, changed && "border-sky-400 bg-sky-50/50")}
                  value={d.recordType}
                  onFocus={() => setActive(s.id)}
                  onChange={(e) => set(s.id, { recordType: e.target.value, confirmed: true })}
                >
                  {RECORD_TYPES.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label}
                    </option>
                  ))}
                </select>
                <input aria-label="Document date" type="date" className={inputClass} value={d.documentDate} onFocus={() => setActive(s.id)} onChange={(e) => set(s.id, { documentDate: e.target.value })} />
                <button
                  type="button"
                  onClick={() => {
                    set(s.id, { confirmed: !d.confirmed });
                    setActive(s.id);
                  }}
                  className={clsx(buttonClass(d.confirmed ? "primary" : "secondary", "md"), "min-w-28")}
                >
                  <Check className="size-4" /> {d.confirmed ? (changed ? "Corrected" : "Confirmed") : "Confirm"}
                </button>
              </div>
            </Card>
          );
        })}
      </div>

      <div className="space-y-4 lg:sticky lg:top-20 lg:self-start">
        {activeDoc && activeSeg && <DocPreview doc={activeDoc} page={activeSeg.pageStart} height="h-[26rem]" />}

        <Card>
          <CardHeader title="Against the doctor's order" subtitle="Updates as you label" />
          <ul className="divide-y divide-slate-100">
            {checklist.map(({ item, status }) => (
              <li key={item.id} className="flex items-center gap-3 px-5 py-2.5">
                {status === "received" ? <CheckCircle2 className="size-4 text-emerald-600" /> : status === "out_of_range" ? <AlertCircle className="size-4 text-amber-600" /> : <CircleDashed className="size-4 text-rose-500" />}
                <span className="min-w-0 flex-1">
                  <span className="block text-sm text-slate-800">{recordTypeLabel(item.recordType)}</span>
                  <span className="block text-xs text-slate-500">{range(item.dateFrom, item.dateTo)}</span>
                </span>
                <span className={clsx("text-xs font-medium", status === "received" ? "text-emerald-700" : status === "out_of_range" ? "text-amber-700" : "text-rose-600")}>
                  {status === "received" ? "Received" : status === "out_of_range" ? "Outside time frame" : "Missing"}
                </span>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-5 py-4">
            <span className="flex items-center gap-2 text-sm text-slate-500">
              <FileStack className="size-4" /> {confirmedCount} of {segments.length} confirmed
              {confirmedCount < segments.length && (
                <button type="button" onClick={() => setDrafts((all) => Object.fromEntries(Object.entries(all).map(([k, v]) => [k, { ...v, confirmed: true }])))} className="font-medium text-brand-700 hover:underline">
                  Confirm all
                </button>
              )}
            </span>
            <button type="button" disabled={pending || confirmedCount < segments.length} onClick={file} className={buttonClass("primary", "md")}>
              {pending && <Loader2 className="size-4 animate-spin" />} File to patient page
            </button>
          </div>
        </Card>
      </div>
    </div>
  );
}
