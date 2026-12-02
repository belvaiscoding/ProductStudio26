import clsx from "clsx";
import { Download, ExternalLink, FileText } from "lucide-react";
import { bytes } from "@/lib/format";
import type { StoredDocument } from "@/lib/types";

export function fileUrl(doc: Pick<StoredDocument, "id">, opts: { token?: string; page?: number; download?: boolean } = {}) {
  const q = new URLSearchParams();
  if (opts.token) q.set("t", opts.token);
  if (opts.download) q.set("download", "1");
  const qs = q.toString();
  return `/api/files/${doc.id}${qs ? `?${qs}` : ""}${opts.page ? `#page=${opts.page}` : ""}`;
}

/** Inline PDF or image viewer with open/download links. */
export function DocPreview({
  doc,
  token,
  page,
  className,
  height = "h-[32rem]",
}: {
  doc: StoredDocument;
  token?: string;
  page?: number;
  className?: string;
  height?: string;
}) {
  const isPdf = doc.mimeType === "application/pdf";
  const isImage = doc.mimeType.startsWith("image/") && doc.mimeType !== "image/heic";
  return (
    <div className={clsx("overflow-hidden rounded-control border border-frost-line bg-muted-wash", className)}>
      <div className="flex items-center gap-2 border-b border-frost-line bg-surface px-3 py-2">
        <FileText className="size-4 shrink-0 text-ink-muted" aria-hidden />
        <span className="min-w-0 flex-1 truncate text-sm font-medium text-ink">{doc.filename}</span>
        <span className="hidden text-xs text-ink-muted sm:inline">
          {doc.pageCount > 1 ? `${doc.pageCount} pages · ` : ""}
          {bytes(doc.size)}
        </span>
        <a href={fileUrl(doc, { token, page })} target="_blank" rel="noreferrer" className="rounded p-1 text-ink-muted hover:bg-muted-wash hover:text-ink" aria-label="Open in new tab">
          <ExternalLink className="size-4"/>
        </a>
        <a href={fileUrl(doc, { token, download: true })} className="rounded p-1 text-ink-muted hover:bg-muted-wash hover:text-ink" aria-label="Download">
          <Download className="size-4"/>
        </a>
      </div>
      {isPdf ? (
        <iframe key={`${doc.id}-${page ?? 1}`} src={fileUrl(doc, { token, page })} title={doc.filename} className={clsx("w-full bg-surface", height)} />
      ) : isImage ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={fileUrl(doc, { token })} alt={doc.filename} className={clsx("w-full object-contain", height)} />
      ) : (
        <div className="flex h-40 items-center justify-center text-sm text-ink-muted">Preview not available. Use download.</div>
      )}
    </div>
  );
}
