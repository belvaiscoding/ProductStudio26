export type RGB = [number, number, number];
export type FontKey = "regular" | "bold" | "italic" | "mono" | "script";

export type PdfOp =
  | { kind: "text"; x: number; y: number; text: string; size: number; font: FontKey; color?: RGB }
  | { kind: "rect"; x: number; y: number; w: number; h: number; fill?: RGB; stroke?: RGB; width?: number }
  | { kind: "line"; x1: number; y1: number; x2: number; y2: number; color?: RGB; width?: number };

const FONT_NAMES: Record<FontKey, { ref: string; base: string }> = {
  regular: { ref: "F1", base: "Helvetica" },
  bold: { ref: "F2", base: "Helvetica-Bold" },
  italic: { ref: "F3", base: "Helvetica-Oblique" },
  mono: { ref: "F4", base: "Courier" },
  script: { ref: "F5", base: "Times-BoldItalic" },
};

export const PAGE_W = 612;
export const PAGE_H = 792;

/** PDF base fonts only cover Latin-1, and the content streams must stay ASCII for the mock parser. */
export function toAscii(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[–—]/g, "-")
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/·/g, "-")
    .replace(/[^\x20-\x7e]/g, "");
}

function escapeText(text: string) {
  return toAscii(text).replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
}

const num = (n: number) => (Math.round(n * 100) / 100).toString();
const rgb = (c: RGB) => c.map((v) => num(v)).join(" ");

function renderOps(ops: PdfOp[]): string {
  const out: string[] = [];
  for (const op of ops) {
    if (op.kind === "text") {
      const font = FONT_NAMES[op.font].ref;
      out.push(`BT /${font} ${num(op.size)} Tf ${rgb(op.color ?? [0.1, 0.12, 0.16])} rg ${num(op.x)} ${num(op.y)} Td (${escapeText(op.text)}) Tj ET`);
    } else if (op.kind === "rect") {
      if (op.fill) out.push(`${rgb(op.fill)} rg ${num(op.x)} ${num(op.y)} ${num(op.w)} ${num(op.h)} re f`);
      if (op.stroke) out.push(`${num(op.width ?? 0.75)} w ${rgb(op.stroke)} RG ${num(op.x)} ${num(op.y)} ${num(op.w)} ${num(op.h)} re S`);
    } else {
      out.push(`${num(op.width ?? 0.75)} w ${rgb(op.color ?? [0.6, 0.62, 0.66])} RG ${num(op.x1)} ${num(op.y1)} m ${num(op.x2)} ${num(op.y2)} l S`);
    }
  }
  return out.join("\n");
}

/** Builds an uncompressed PDF whose page content streams appear in page order. */
export function buildPdf(pages: PdfOp[][], title = "Document"): Buffer {
  const objects: string[] = [];
  const fontKeys = Object.keys(FONT_NAMES) as FontKey[];
  const firstFontObj = 3;
  const firstPageObj = firstFontObj + fontKeys.length;
  const pageObjNums = pages.map((_, i) => firstPageObj + i * 2);

  objects[1] = `<< /Type /Catalog /Pages 2 0 R >>`;
  objects[2] = `<< /Type /Pages /Kids [${pageObjNums.map((n) => `${n} 0 R`).join(" ")}] /Count ${pages.length} >>`;
  const fontRefs = fontKeys
    .map((key, i) => {
      objects[firstFontObj + i] = `<< /Type /Font /Subtype /Type1 /BaseFont /${FONT_NAMES[key].base} /Encoding /WinAnsiEncoding >>`;
      return `/${FONT_NAMES[key].ref} ${firstFontObj + i} 0 R`;
    })
    .join(" ");

  pages.forEach((ops, i) => {
    const pageNum = pageObjNums[i];
    const contentNum = pageNum + 1;
    const stream = renderOps(ops);
    objects[pageNum] = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] /Resources << /Font << ${fontRefs} >> >> /Contents ${contentNum} 0 R >>`;
    objects[contentNum] = `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`;
  });

  const infoNum = objects.length;
  objects[infoNum] = `<< /Title (${escapeText(title)}) /Producer (Serona demo) >>`;

  let body = "%PDF-1.4\n";
  const offsets: number[] = [];
  for (let n = 1; n < objects.length; n++) {
    offsets[n] = body.length;
    body += `${n} 0 obj\n${objects[n]}\nendobj\n`;
  }
  const xrefStart = body.length;
  body += `xref\n0 ${objects.length}\n0000000000 65535 f \n`;
  for (let n = 1; n < objects.length; n++) body += `${String(offsets[n]).padStart(10, "0")} 00000 n \n`;
  body += `trailer\n<< /Size ${objects.length} /Root 1 0 R /Info ${infoNum} 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`;
  return Buffer.from(body, "latin1");
}

const INK: RGB = [0.1, 0.12, 0.16];
const MUTED: RGB = [0.42, 0.45, 0.5];

/** A tiny top-down layout helper so templates read like documents, not coordinates. */
export class PageBuilder {
  ops: PdfOp[] = [];
  y = PAGE_H - 54;
  readonly left = 54;
  readonly right = PAGE_W - 54;

  text(text: string, opts: { size?: number; font?: FontKey; x?: number; color?: RGB; advance?: number } = {}) {
    const size = opts.size ?? 10;
    this.ops.push({ kind: "text", x: opts.x ?? this.left, y: this.y, text, size, font: opts.font ?? "regular", color: opts.color ?? INK });
    this.y -= opts.advance ?? size + 5;
  }

  muted(text: string, size = 8.5) {
    this.text(text, { size, color: MUTED });
  }

  gap(h = 8) {
    this.y -= h;
  }

  rule(color: RGB = [0.8, 0.82, 0.85]) {
    this.ops.push({ kind: "line", x1: this.left, y1: this.y + 4, x2: this.right, y2: this.y + 4, color });
    this.y -= 8;
  }

  heading(text: string) {
    this.gap(4);
    this.text(text.toUpperCase(), { size: 9, font: "bold", color: [0.2, 0.3, 0.38] });
  }

  paragraph(text: string, size = 10) {
    const maxChars = Math.floor((this.right - this.left) / (size * 0.5));
    for (const line of wrap(text, maxChars)) this.text(line, { size, advance: size + 4 });
    this.gap(4);
  }

  field(label: string, value: string, x = this.left, width = 240) {
    this.ops.push({ kind: "text", x, y: this.y, text: label, size: 7.5, font: "regular", color: MUTED });
    this.ops.push({ kind: "text", x, y: this.y - 12, text: value, size: 10, font: "regular", color: INK });
    this.ops.push({ kind: "line", x1: x, y1: this.y - 16, x2: x + width - 12, y2: this.y - 16, color: [0.75, 0.77, 0.8] });
  }

  fieldRow(fields: [string, string][]) {
    const width = (this.right - this.left) / fields.length;
    fields.forEach(([label, value], i) => this.field(label, value, this.left + i * width, width));
    this.y -= 30;
  }

  checkbox(label: string, checked: boolean, x = this.left, detail?: string) {
    this.ops.push({ kind: "rect", x, y: this.y - 2, w: 9, h: 9, stroke: [0.3, 0.32, 0.36], width: 0.8 });
    if (checked) this.ops.push({ kind: "text", x: x + 1.2, y: this.y - 0.5, text: "X", size: 9, font: "bold", color: [0.05, 0.15, 0.45] });
    this.ops.push({ kind: "text", x: x + 15, y: this.y, text: label, size: 9.5, font: "regular", color: INK });
    if (detail) this.ops.push({ kind: "text", x: x + 175, y: this.y, text: detail, size: 9, font: "italic", color: [0.05, 0.15, 0.45] });
  }

  band(color: RGB, height: number) {
    this.ops.push({ kind: "rect", x: 0, y: PAGE_H - height, w: PAGE_W, h: height, fill: color });
  }
}

export function wrap(text: string, maxChars: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    if ((line + " " + word).trim().length > maxChars) {
      if (line) lines.push(line);
      line = word;
    } else {
      line = (line + " " + word).trim();
    }
  }
  if (line) lines.push(line);
  return lines;
}
