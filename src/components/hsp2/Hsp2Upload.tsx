"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import { FileText, FlaskConical, Loader2, Send, Upload, X } from "lucide-react";
import { openLinkAction, submitRecordsAction } from "@/app/actions";
import { Card, CardHeader, Label, buttonClass, inputClass } from "@/components/ui";
import { bytes } from "@/lib/format";

/** Flips the request to "Opened" once the page is actually viewed (not on link prefetch). */
export function MarkOpened({ token }: { token: string }) {
  const done = useRef(false);
  useEffect(() => {
    if (done.current) return;
    done.current = true;
    void openLinkAction(token);
  }, [token]);
  return null;
}

export function Hsp2Upload({ token, defaultSender, items }: { token: string; defaultSender: string; items: { id: string; label: string; range: string }[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [files, setFiles] = useState<File[]>([]);
  const [drag, setDrag] = useState(false);
  const [sender, setSender] = useState(defaultSender);
  const [note, setNote] = useState("");
  const [sample, setSample] = useState<"" | "compiled" | "electronic">("");
  const [sampleItems, setSampleItems] = useState<string[]>(items.map((i) => i.id));
  const [error, setError] = useState<string | null>(null);

  const add = (list: FileList | null) => list && setFiles((f) => [...f, ...Array.from(list)]);
  const total = files.length + (sample ? 1 : 0);

  const submit = () => {
    setError(null);
    const fd = new FormData();
    fd.set("senderName", sender);
    fd.set("note", note);
    files.forEach((f) => fd.append("files", f));
    if (sample) {
      fd.set("sample", sample);
      fd.set("sampleItems", JSON.stringify(sampleItems));
    }
    start(async () => {
      const res = await submitRecordsAction(token, fd);
      if (res.ok) {
        router.refresh();
        window.scrollTo({ top: 0, behavior: "smooth" });
      } else setError(res.error);
    });
  };

  return (
    <Card className="mt-5">
      <CardHeader title="Send the records" subtitle="Upload PDFs or photos. A scanned paper chart as one PDF is fine." />
      <div className="space-y-4 p-5">
        <label
          onDragOver={(e) => (e.preventDefault(), setDrag(true))}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDrag(false);
            add(e.dataTransfer.files);
          }}
          className={clsx("flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-8 text-center transition", drag ? "border-brand-500 bg-brand-50" : "border-slate-300 hover:border-brand-400 hover:bg-slate-50")}
        >
          <Upload className="size-7 text-slate-400" />
          <span className="mt-2 text-sm font-medium text-slate-800">Drop files here or tap to choose</span>
          <span className="text-xs text-slate-500">PDF, JPG or PNG · multiple files OK</span>
          <input type="file" multiple accept="application/pdf,image/*" className="sr-only" onChange={(e) => add(e.target.files)} />
        </label>

        {files.length > 0 && (
          <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
            {files.map((f, i) => (
              <li key={`${f.name}-${i}`} className="flex items-center gap-2 px-3 py-2 text-sm">
                <FileText className="size-4 shrink-0 text-slate-400" />
                <span className="min-w-0 flex-1 truncate">{f.name}</span>
                <span className="text-xs text-slate-400">{bytes(f.size)}</span>
                <button type="button" onClick={() => setFiles((fs) => fs.filter((_, j) => j !== i))} className="rounded p-1 text-slate-400 hover:text-rose-600" aria-label="Remove">
                  <X className="size-4" />
                </button>
              </li>
            ))}
          </ul>
        )}

        <div className="rounded-lg border border-dashed border-violet-300 bg-violet-50/50 p-3">
          <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-violet-700">
            <FlaskConical className="size-3.5" /> Demo: no files handy?
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {(
              [
                ["", "None"],
                ["compiled", "Scanned paper chart (1 PDF)"],
                ["electronic", "Separate electronic files"],
              ] as const
            ).map(([v, label]) => (
              <button key={v} type="button" onClick={() => setSample(v)} className={clsx("rounded-full px-3 py-1 text-xs font-medium", sample === v ? "bg-violet-600 text-white" : "bg-white text-violet-800 ring-1 ring-violet-200 hover:bg-violet-100")}>
                {label}
              </button>
            ))}
          </div>
          {sample && (
            <div className="mt-3 space-y-1">
              <p className="text-xs text-violet-800">Include (uncheck one to demo a gap):</p>
              {items.map((i) => (
                <label key={i.id} className="flex items-center gap-2 text-sm text-slate-700">
                  <input type="checkbox" className="accent-violet-600" checked={sampleItems.includes(i.id)} onChange={() => setSampleItems((s) => (s.includes(i.id) ? s.filter((x) => x !== i.id) : [...s, i.id]))} />
                  {i.label} <span className="text-xs text-slate-400">{i.range}</span>
                </label>
              ))}
            </div>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="sender">Your name</Label>
            <input id="sender" className={inputClass} value={sender} onChange={(e) => setSender(e.target.value)} />
          </div>
          <div>
            <Label htmlFor="note" hint="(optional)">
              Note to the requesting team
            </Label>
            <input id="note" className={inputClass} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Pathology is still at our reference lab" />
          </div>
        </div>

        {error && <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}

        <button type="button" disabled={pending || total === 0 || !sender.trim() || (sample !== "" && sampleItems.length === 0 && files.length === 0)} onClick={submit} className={clsx(buttonClass("primary", "lg"), "w-full")}>
          {pending ? <Loader2 className="size-5 animate-spin" /> : <Send className="size-5" />} Mark records sent
        </button>
      </div>
    </Card>
  );
}
