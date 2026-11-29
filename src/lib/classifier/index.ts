import { MockClassifier } from "./mock";
import type { DocumentClassifier } from "./types";

export type { ClassificationResult, DocumentClassifier, SegmentSuggestion } from "./types";

let instance: DocumentClassifier | undefined;

/** Swap this for a real OCR/ML-backed implementation without touching callers. */
export function getClassifier(): DocumentClassifier {
  instance ??= new MockClassifier();
  return instance;
}
