import { RECORD_TYPES, recordTypeLabel } from "../recordTypes";
import { extractPdfPages } from "./pdfText";
import type { ClassificationResult, ClassifierInput, DocumentClassifier, SegmentSuggestion } from "./types";

function keywordPattern(keyword: string) {
  const escaped = keyword.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/_/g, " ");
  return new RegExp(`\\b${escaped}\\b`, "gi");
}

const PATTERNS = RECORD_TYPES.filter((t) => t.id !== "other").map((t) => ({
  id: t.id,
  keywords: t.keywords.map(keywordPattern),
  titles: t.titles.map((title) => new RegExp(`^\\s*${title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`, "im")),
}));

/** Splits "StAgnes_OperativeReport-2023.pdf" into "st agnes operative report 2023 pdf". */
function normalizeFilename(filename: string) {
  return filename
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/[_\-.]+/g, " ")
    .toLowerCase();
}

interface Score {
  id: string;
  score: number;
  titleHit: boolean;
}

function scoreText(text: string, titleRegion: string): Score[] {
  return PATTERNS.map((p) => {
    const titleHit = p.titles.some((re) => re.test(titleRegion));
    const hits = p.keywords.reduce((n, re) => n + (text.match(re)?.length ?? 0), 0);
    return { id: p.id, score: hits + (titleHit ? 8 : 0), titleHit };
  }).sort((a, b) => b.score - a.score);
}

function findDate(text: string): string | null {
  const service = text.match(/date of service\s*(\d{2})\/(\d{2})\/(\d{4})/i);
  if (service) return `${service[3]}-${service[1]}-${service[2]}`;
  const iso = text.match(/(20\d{2})[-_](\d{2})[-_](\d{2})/);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;
  return null;
}

function fromFilename(input: ClassifierInput, pageCount: number): SegmentSuggestion {
  const name = normalizeFilename(input.filename);
  const [best] = scoreText(name, "");
  if (!best || best.score === 0) {
    return {
      pageStart: 1,
      pageEnd: pageCount,
      recordType: "other",
      confidence: 0.32,
      documentDate: findDate(input.filename),
      rationale: "No recognizable text or filename. Needs a human label.",
    };
  }
  return {
    pageStart: 1,
    pageEnd: pageCount,
    recordType: best.id,
    confidence: Math.min(0.84, 0.62 + best.score * 0.08),
    documentDate: findDate(input.filename),
    rationale: `Filename suggests ${recordTypeLabel(best.id).toLowerCase()}.`,
  };
}

/**
 * Heuristic stand-in for a real document parser.
 * Reads page text when it can, labels each page by keyword and title matches,
 * and merges consecutive pages that belong to the same document.
 */
export class MockClassifier implements DocumentClassifier {
  readonly name = "Serona mock classifier v0.3";

  async classify(input: ClassifierInput): Promise<ClassificationResult> {
    return this.classifySync(input);
  }

  classifySync(input: ClassifierInput): ClassificationResult {
    const isPdf = input.mimeType === "application/pdf" || input.filename.toLowerCase().endsWith(".pdf");
    if (!isPdf) {
      return { pageCount: 1, layout: "single", segments: [fromFilename(input, 1)] };
    }

    const { pageCount, pages } = extractPdfPages(input.bytes);
    if (pages.every((p) => !p.trim())) {
      return { pageCount, layout: "single", segments: [fromFilename(input, pageCount)] };
    }

    const perPage = pages.map((text, i) => {
      const titleRegion = text.split("\n").slice(0, 8).join("\n");
      const [best, second] = scoreText(text, titleRegion);
      const continued = /\(continued\)/i.test(titleRegion);
      const margin = best.score - (second?.score ?? 0);
      const confidence = best.score === 0 ? 0.3 : Math.min(0.98, 0.7 + (best.titleHit ? 0.14 : 0) + Math.min(margin, 10) * 0.014);
      return {
        page: i + 1,
        type: best.score === 0 ? "other" : best.id,
        confidence,
        date: findDate(text),
        continued,
        titleHit: best.titleHit,
      };
    });

    const segments: SegmentSuggestion[] = [];
    for (const page of perPage) {
      const last = segments[segments.length - 1];
      if (last && last.recordType === page.type && (page.continued || last.documentDate === page.date)) {
        last.pageEnd = page.page;
        last.confidence = Math.min(last.confidence, page.confidence);
        continue;
      }
      segments.push({
        pageStart: page.page,
        pageEnd: page.page,
        recordType: page.type,
        confidence: page.confidence,
        documentDate: page.date,
        rationale: page.titleHit
          ? `Page title reads "${recordTypeLabel(page.type)}".`
          : page.type === "other"
            ? "No recognizable document type on this page."
            : `Page text mentions ${recordTypeLabel(page.type).toLowerCase()} terms.`,
      });
    }

    return { pageCount, layout: segments.length > 1 ? "compiled" : "single", segments };
  }
}
