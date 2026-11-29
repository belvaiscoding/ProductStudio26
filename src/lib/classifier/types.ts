export interface ClassifierInput {
  filename: string;
  mimeType: string;
  bytes: Uint8Array;
}

export interface SegmentSuggestion {
  pageStart: number;
  pageEnd: number;
  recordType: string;
  /** 0 to 1. Shown to the reviewer so low-confidence labels get a second look. */
  confidence: number;
  documentDate: string | null;
  rationale: string;
}

export interface ClassificationResult {
  pageCount: number;
  /** "compiled" means one file holds several documents, as with a scanned paper chart. */
  layout: "single" | "compiled";
  segments: SegmentSuggestion[];
}

/**
 * Anything that can turn an uploaded file into labeled segments.
 * The demo ships a heuristic mock; an OCR or ML service can implement the same interface.
 */
export interface DocumentClassifier {
  readonly name: string;
  classify(input: ClassifierInput): Promise<ClassificationResult>;
}
