"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import { FileText, Loader2, Send, Upload, X } from "lucide-react";
import { openLinkAction, submitRecordsAction } from "@/app/actions";
import { Card, CardHeader, Label, buttonClass, inputClass } from "@/components/ui";
import { bytes } from "@/lib/format";

/** Flips the request to "Opened"once the page is actually viewed (not on link prefetch). */
export function MarkOpened({ token }: { token: string }) {
  const done = useRef(false);
  useEffect(() => {
    if (done.current) return;
    done.current = true;
    void openLinkAction(token);
  }, [token]);
  return null;
}

export function Hsp2Upload({ token, defaultSender }: { token: string; defaultSender: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [files, setFiles] = useState<File[]>([]);
  const [drag, setDrag] = useState(false);
  const [sender, setSender] = useState(defaultSender);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);

  const add = (list: FileList | null) => list && setFiles((f) => [...f, ...Array.from(list)]);

  const submit = () => {
    setError(null);
    const fd = new FormData();
    fd.set("senderName", sender);
    fd.set("note", note);
    files.forEach((f) => fd.append("files", f));
    start(async () => {
      const res = await submitRecordsAction(token, fd);
      if (res.ok) {
        router.refresh();
        window.scrollTo({ top: 0, behavior: "smooth"});
      } else setError(res.error);
    });
  };

  return (
    <Card className="mt-5">
      <CardHeader title="Send the records" subtitle="PDFs or photos are fine. A scanned paper chart can go in as one file."/>
      <div className="space-y-4 p-5">
        <label
          onDragOver={(e) => (e.preventDefault(), setDrag(true))}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDrag(false);
            add(e.dataTransfer.files);
          }}
          className={clsx("flex cursor-pointer flex-col items-center justify-center rounded-panel border-2 border-dashed px-6 py-8 text-center transition", drag ? "border-violet bg-violet-wash": "border-frost-line hover:border-violet hover:bg-muted-wash")}
        >
          <Upload className="size-7 text-ink-muted"/>
          <span className="mt-2 text-sm font-medium text-ink">Drop files here or tap to choose</span>
          <span className="text-xs text-ink-muted">PDF, JPG or PNG. You can add several files.</span>
          <input type="file" multiple accept="application/pdf,image/*" className="sr-only" onChange={(e) => add(e.target.files)} />
        </label>

        {files.length > 0 && (
          <ul className="divide-y divide-frost-line rounded-control border border-frost-line">
            {files.map((f, i) => (
              <li key={`${f.name}-${i}`} className="flex items-center gap-2 px-3 py-2 text-sm">
                <FileText className="size-4 shrink-0 text-ink-muted"/>
                <span className="min-w-0 flex-1 truncate">{f.name}</span>
                <span className="text-xs text-ink-muted">{bytes(f.size)}</span>
                <button type="button" onClick={() => setFiles((fs) => fs.filter((_, j) => j !== i))} className="rounded p-1 text-ink-muted hover:text-rose" aria-label="Remove">
                  <X className="size-4"/>
                </button>
              </li>
            ))}
          </ul>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="sender">Your name</Label>
            <input id="sender" className={inputClass} value={sender} onChange={(e) => setSender(e.target.value)} />
          </div>
          <div>
            <Label htmlFor="note" hint="(optional)">
              Note to the requesting team
            </Label>
            <input id="note" className={inputClass} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Anything we should know, like a report that is still on its way"/>
          </div>
        </div>

        {error && <p className="rounded-control bg-rose-wash px-3 py-2 text-sm text-rose">{error}</p>}

        <button type="button" disabled={pending || files.length === 0 || !sender.trim()} onClick={submit} className={clsx(buttonClass("primary", "lg"), "w-full")}>
          {pending ? <Loader2 className="size-5 animate-spin"/> : <Send className="size-5"/>} Send records
        </button>
      </div>
    </Card>
  );
}
