/**
 * Reads page text out of simple, uncompressed PDFs like the ones the demo generates.
 * Real scanned or compressed PDFs return empty pages, and the classifier falls back to the filename.
 */
export function extractPdfPages(bytes: Uint8Array): { pageCount: number; pages: string[] } {
  const raw = Buffer.from(bytes).toString("latin1");
  const pageCount = (raw.match(/\/Type\s*\/Page(?!s)/g) ?? []).length || 1;
  const streams = [...raw.matchAll(/stream\r?\n([\s\S]*?)\r?\nendstream/g)].map((m) => m[1]);
  const textStreams = streams.map((s) =>
    [...s.matchAll(/\(((?:\\.|[^\\)])*)\)\s*Tj/g)]
      .map((m) => m[1].replace(/\\([\\()])/g, "$1"))
      .join("\n"),
  );
  if (textStreams.length !== pageCount || textStreams.every((t) => !t.trim())) {
    return { pageCount, pages: Array.from({ length: pageCount }, () => "") };
  }
  return { pageCount, pages: textStreams };
}
