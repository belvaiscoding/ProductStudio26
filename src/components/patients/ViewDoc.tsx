"use client";

import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { DocPreview } from "@/components/DocPreview";
import type { StoredDocument } from "@/lib/types";

/** A document row that opens the file in a modal viewer. */
export function ViewDoc({ doc, page, children, className }: { doc: StoredDocument; page?: number; children: React.ReactNode; className?: string }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape"&& setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={className}>
        {children}
      </button>
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4" onClick={() => setOpen(false)}>
          <div className="relative w-full max-w-4xl animate-slide-up" onClick={(e) => e.stopPropagation()}>
            <button type="button" onClick={() => setOpen(false)} className="absolute -top-10 right-0 flex items-center gap-1 text-sm text-ink/90 hover:text-ink">
              <X className="size-4"/> Close
            </button>
            <DocPreview doc={doc} page={page} height="h-[80vh]" className="bg-surface shadow-lift"/>
          </div>
        </div>
      )}
    </>
  );
}
