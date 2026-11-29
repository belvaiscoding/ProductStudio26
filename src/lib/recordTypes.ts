export interface RecordTypeDef {
  id: string;
  label: string;
  /** Lowercase phrases that suggest this type in a filename or page text. */
  keywords: string[];
  /** Phrases that, when they appear as a page title, are near-certain. */
  titles: string[];
}

export const RECORD_TYPES: RecordTypeDef[] = [
  {
    id: "operative_report",
    label: "Operative report",
    keywords: ["operative", "op note", "op_note", "opnote", "procedure note", "surgeon", "postoperative diagnosis"],
    titles: ["operative report", "operative note"],
  },
  {
    id: "discharge_summary",
    label: "Discharge summary",
    keywords: ["discharge", "dischargesummary", "disposition"],
    titles: ["discharge summary"],
  },
  {
    id: "history_physical",
    label: "History & physical",
    keywords: ["history and physical", "h&p", "h_p", "hpi", "admission note"],
    titles: ["history and physical"],
  },
  {
    id: "imaging_report",
    label: "Imaging report",
    keywords: ["radiology", "imaging", "ct ", "ct_", "mri", "x-ray", "xray", "ultrasound", "impression", "contrast"],
    titles: ["radiology report", "imaging report"],
  },
  {
    id: "pathology_report",
    label: "Pathology report",
    keywords: ["pathology", "path_report", "specimen", "biopsy", "gross description", "microscopic"],
    titles: ["surgical pathology report", "pathology report"],
  },
  {
    id: "lab_results",
    label: "Lab results",
    keywords: ["lab", "labs", "cbc", "cmp", "bmp", "panel", "reference range", "hemoglobin"],
    titles: ["laboratory results", "lab results"],
  },
  {
    id: "medication_list",
    label: "Medication list",
    keywords: ["medication", "medlist", "med_list", "meds", "prescription", "dose", "pharmacy"],
    titles: ["medication list", "current medications"],
  },
  {
    id: "cardiology_report",
    label: "Cardiology report",
    keywords: ["cardiac", "cath", "echo", "echocardiogram", "ejection fraction", "ekg", "ecg", "coronary"],
    titles: ["cardiac catheterization report", "echocardiogram report", "cardiology report"],
  },
  {
    id: "progress_notes",
    label: "Progress notes",
    keywords: ["progress", "office visit", "follow-up visit", "subjective", "assessment and plan"],
    titles: ["progress note", "office visit note"],
  },
  {
    id: "anesthesia_record",
    label: "Anesthesia record",
    keywords: ["anesthesia", "anesthetic", "asa class", "airway"],
    titles: ["anesthesia record"],
  },
  {
    id: "other",
    label: "Other document",
    keywords: [],
    titles: [],
  },
];

export const REQUESTABLE_TYPES = RECORD_TYPES.filter((t) => t.id !== "other");

const byId = new Map(RECORD_TYPES.map((t) => [t.id, t]));

export function recordTypeLabel(id: string): string {
  return byId.get(id)?.label ?? "Other document";
}

export interface OrderPreset {
  id: string;
  label: string;
  items: { recordType: string; yearsBack: number; note?: string }[];
}

/** One-tap starting points that mirror common doctor's orders. */
export const ORDER_PRESETS: OrderPreset[] = [
  {
    id: "abdominal_surgery",
    label: "Prior abdominal surgery",
    items: [
      { recordType: "operative_report", yearsBack: 5 },
      { recordType: "pathology_report", yearsBack: 5 },
      { recordType: "discharge_summary", yearsBack: 5 },
      { recordType: "imaging_report", yearsBack: 2, note: "CT abdomen/pelvis" },
    ],
  },
  {
    id: "cardiac_history",
    label: "Cardiac history",
    items: [
      { recordType: "cardiology_report", yearsBack: 3, note: "Most recent cath and echo" },
      { recordType: "discharge_summary", yearsBack: 3 },
      { recordType: "medication_list", yearsBack: 1 },
    ],
  },
  {
    id: "primary_care",
    label: "Primary care summary",
    items: [
      { recordType: "progress_notes", yearsBack: 1 },
      { recordType: "medication_list", yearsBack: 1 },
      { recordType: "lab_results", yearsBack: 1 },
    ],
  },
];
