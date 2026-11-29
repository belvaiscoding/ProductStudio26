import { REQUESTABLE_TYPES, recordTypeLabel } from "../recordTypes";
import { buildPdf, PageBuilder, PAGE_H, PAGE_W, type PdfOp } from "./writer";

export interface DocPatient {
  firstName: string;
  lastName: string;
  dob: string;
  sex: string;
  mrn?: string;
}

export interface DocFacility {
  name: string;
  address: string;
}

function usDate(iso: string) {
  const [y, m, d] = iso.split("-");
  return `${m}/${d}/${y}`;
}

function facilityMrn(facility: DocFacility, patient: DocPatient) {
  const seed = [...(facility.name + patient.lastName + patient.dob)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 9_000_000, 7);
  const prefix = facility.name
    .split(/\s+/)
    .filter((w) => /^[A-Z]/.test(w))
    .slice(0, 2)
    .map((w) => w[0])
    .join("");
  return `${prefix}-${1_000_000 + seed}`;
}

export interface UmrfInput {
  patient: DocPatient & { mrn: string };
  requester: DocFacility & { unit: string; fax: string };
  releaseFrom: DocFacility;
  items: { recordType: string; dateFrom: string; dateTo: string; note?: string | null }[];
  orderingDoctor: string;
  witness: string;
  signedOn: string;
}

/** A paper-style Universal Medical Request Form, as it would look scanned after signing. */
export function umrfPdf(input: UmrfInput): Buffer {
  const p = new PageBuilder();
  p.band([0.93, 0.95, 0.97], 92);
  p.text("UNIVERSAL MEDICAL REQUEST FORM", { size: 15, font: "bold", advance: 17 });
  p.text("Authorization for Use and Disclosure of Protected Health Information", { size: 9.5, color: [0.35, 0.38, 0.42], advance: 13 });
  p.muted(`${input.requester.name} - ${input.requester.address}`);
  p.gap(18);

  p.heading("1. Patient");
  p.fieldRow([
    ["Patient name", `${input.patient.firstName} ${input.patient.lastName}`],
    ["Date of birth", usDate(input.patient.dob)],
    ["MRN (requesting facility)", input.patient.mrn],
  ]);

  p.heading("2. Release records from");
  p.fieldRow([
    ["Facility / provider", input.releaseFrom.name],
    ["Address", input.releaseFrom.address],
  ]);

  p.heading("3. Release records to");
  p.fieldRow([
    ["Requesting facility", `${input.requester.name}, ${input.requester.unit}`],
    ["Return fax", input.requester.fax],
  ]);

  p.heading("4. Information to be released");
  const requested = new Map(input.items.map((i) => [i.recordType, i]));
  const types = REQUESTABLE_TYPES.slice(0, 10);
  for (const type of types) {
    const item = requested.get(type.id);
    const detail = item ? `${usDate(item.dateFrom)} - ${usDate(item.dateTo)}${item.note ? `  (${item.note})` : ""}` : undefined;
    p.checkbox(type.label, Boolean(item), p.left, detail);
    p.y -= 15;
  }
  p.gap(4);

  p.heading("5. Purpose of disclosure");
  p.checkbox("Continuity of care (current inpatient admission)", true);
  p.y -= 20;

  p.heading("6. Authorization");
  p.paragraph(
    "I authorize the release of the information above. I understand this authorization may be revoked in writing at any time except to the extent action has already been taken. This authorization expires 90 days from the date signed. Information disclosed may be subject to redisclosure by the recipient.",
    8.5,
  );
  p.gap(10);

  const sigY = p.y;
  p.ops.push({ kind: "text", x: p.left + 6, y: sigY + 4, text: `${input.patient.firstName} ${input.patient.lastName}`, size: 21, font: "script", color: [0.08, 0.16, 0.48] });
  p.ops.push({ kind: "line", x1: p.left, y1: sigY, x2: p.left + 250, y2: sigY, color: [0.3, 0.32, 0.36] });
  p.ops.push({ kind: "text", x: p.left, y: sigY - 11, text: "Signature of patient or legal representative", size: 7.5, font: "regular", color: [0.42, 0.45, 0.5] });
  p.ops.push({ kind: "text", x: p.left + 300, y: sigY + 4, text: usDate(input.signedOn), size: 13, font: "script", color: [0.08, 0.16, 0.48] });
  p.ops.push({ kind: "line", x1: p.left + 290, y1: sigY, x2: p.right, y2: sigY, color: [0.3, 0.32, 0.36] });
  p.ops.push({ kind: "text", x: p.left + 290, y: sigY - 11, text: "Date", size: 7.5, font: "regular", color: [0.42, 0.45, 0.5] });
  p.y = sigY - 40;
  p.fieldRow([
    ["Ordering physician", input.orderingDoctor],
    ["Witness", input.witness],
  ]);

  p.ops.push({ kind: "text", x: p.left, y: 36, text: "Form UMRF-1 (Rev. 03/2025)", size: 7, font: "regular", color: [0.55, 0.57, 0.6] });
  return buildPdf([p.ops], "Universal Medical Request Form");
}

export interface ClinicalDocInput {
  recordType: string;
  facility: DocFacility;
  patient: DocPatient;
  date: string;
  procedure: string;
  note?: string | null;
  author: string;
}

interface DocContent {
  title: string;
  sections: [string, string][];
}

function contentFor(input: ClinicalDocInput): DocContent {
  const proc = input.procedure;
  const name = `${input.patient.firstName} ${input.patient.lastName}`;
  switch (input.recordType) {
    case "operative_report":
      return {
        title: "Operative Report",
        sections: [
          ["Preoperative diagnosis", `Indication for ${proc}.`],
          ["Postoperative diagnosis", "Same. No unexpected findings."],
          ["Procedure performed", proc.charAt(0).toUpperCase() + proc.slice(1) + "."],
          ["Surgeon", input.author],
          ["Anesthesia", "General endotracheal anesthesia."],
          ["Findings", "Moderate adhesions in the lower abdomen were lysed sharply. The specimen was removed intact and sent to pathology. Hemostasis was confirmed."],
          ["Description of procedure", `The patient was identified, brought to the operating room, and placed supine. After induction of general anesthesia the abdomen was prepped and draped in sterile fashion. A time-out was performed. Access was obtained and the abdomen was insufflated. The ${proc} was completed without complication. Fascia was closed with absorbable suture and the skin was closed with subcuticular sutures.`],
          ["Estimated blood loss", "50 mL."],
          ["Specimens", "Sent to surgical pathology."],
          ["Complications", "None. The patient tolerated the procedure well and was taken to PACU in stable condition."],
        ],
      };
    case "discharge_summary":
      return {
        title: "Discharge Summary",
        sections: [
          ["Admission diagnosis", input.note ?? `Admitted for ${proc}.`],
          ["Hospital course", `${name} was admitted and underwent ${proc}. Postoperative course was notable for mild ileus, which resolved with bowel rest. Diet was advanced and tolerated. Pain was controlled on oral medication.`],
          ["Disposition", "Discharged home in stable condition."],
          ["Discharge medications", "Acetaminophen 650 mg every 6 hours as needed; oxycodone 5 mg every 6 hours as needed for severe pain, 10 tablets; docusate 100 mg twice daily."],
          ["Follow-up", "Surgical clinic in 2 weeks. Return for fever, worsening pain, or wound drainage."],
        ],
      };
    case "pathology_report":
      return {
        title: "Surgical Pathology Report",
        sections: [
          ["Specimen", `Specimen from ${proc}.`],
          ["Gross description", "Received fresh, labeled with the patient's name. The specimen is oriented and inked. Representative sections are submitted."],
          ["Microscopic", "Sections show benign tissue with chronic inflammation. No dysplasia or malignancy identified. Margins are free of significant pathology."],
          ["Final diagnosis", "Benign. Negative for malignancy."],
        ],
      };
    case "imaging_report":
      return {
        title: "Radiology Report",
        sections: [
          ["Exam", input.note ?? "CT abdomen and pelvis with IV contrast"],
          ["Indication", "Abdominal pain. History of prior abdominal surgery."],
          ["Technique", "Axial images were obtained with intravenous contrast. Coronal and sagittal reformats were reviewed."],
          ["Findings", "Postsurgical changes are noted. No free air. No abscess or fluid collection. Bowel loops are normal in caliber. Liver, spleen, and kidneys are unremarkable."],
          ["Impression", "Expected postsurgical changes. No acute abdominal process."],
        ],
      };
    case "lab_results":
      return {
        title: "Laboratory Results",
        sections: [
          ["Panel", "Complete blood count (CBC) and comprehensive metabolic panel (CMP)."],
          ["CBC", "WBC 7.8 (ref 4.0-11.0). Hemoglobin 12.9 (ref 12.0-16.0). Platelets 248 (ref 150-400)."],
          ["CMP", "Sodium 138. Potassium 4.4. Creatinine 1.1 (ref 0.6-1.2). BUN 22. Glucose 104. ALT 24. AST 21."],
          ["BNP", "BNP 412 pg/mL (reference range under 100)."],
          ["Comment", "Results reviewed by the ordering provider."],
        ],
      };
    case "medication_list":
      return {
        title: "Current Medications",
        sections: [
          ["Active medications", "Furosemide 40 mg by mouth daily. Metoprolol succinate 50 mg daily. Lisinopril 10 mg daily. Atorvastatin 40 mg nightly. Aspirin 81 mg daily."],
          ["Allergies", "Penicillin (rash)."],
          ["Pharmacy", "Medications verified with the patient's pharmacy at the last visit."],
        ],
      };
    case "progress_notes":
      return {
        title: "Office Visit Note",
        sections: [
          ["Subjective", `${name} presents for follow-up. Reports stable exertional dyspnea and mild ankle swelling.`],
          ["Objective", "BP 132/78, HR 72, weight up 2 lb from the prior visit. Trace bilateral lower extremity edema."],
          ["Assessment and plan", "Chronic heart failure, stable. Continue the current regimen. Daily weights. Recheck labs in 3 months."],
        ],
      };
    case "cardiology_report":
      return {
        title: "Cardiac Catheterization Report",
        sections: [
          ["Procedure", input.note ?? "Left heart catheterization with coronary angiography."],
          ["Findings", "Left main without disease. LAD with 40% mid-vessel stenosis. Circumflex and RCA without significant disease."],
          ["Left ventricle", "Ejection fraction estimated at 50%."],
          ["Impression", "Mild non-obstructive coronary artery disease. Medical management recommended."],
        ],
      };
    case "anesthesia_record":
      return {
        title: "Anesthesia Record",
        sections: [
          ["Procedure", proc],
          ["ASA class", "ASA II."],
          ["Airway", "Mallampati II. Grade I view, 7.0 endotracheal tube placed without difficulty."],
          ["Intraoperative course", "Hemodynamically stable throughout. Extubated in the operating room."],
        ],
      };
    case "history_physical":
      return {
        title: "History and Physical",
        sections: [
          ["Chief complaint", input.note ?? "Abdominal pain."],
          ["History of present illness", `${name} presents with abdominal pain. History is notable for ${proc}.`],
          ["Physical exam", "Alert and oriented. Abdomen soft, mildly tender, healed surgical incisions."],
          ["Assessment and plan", "Admit for observation, labs, and imaging."],
        ],
      };
    default:
      return {
        title: recordTypeLabel(input.recordType),
        sections: [["Summary", input.note ?? "Clinical document."]],
      };
  }
}

function docHeader(p: PageBuilder, input: ClinicalDocInput, title: string) {
  p.text(input.facility.name, { size: 13, font: "bold", advance: 15 });
  p.muted(input.facility.address);
  p.gap(10);
  p.text(title.toUpperCase(), { size: 14, font: "bold", color: [0.12, 0.25, 0.35], advance: 20 });
  p.fieldRow([
    ["Patient", `${input.patient.lastName}, ${input.patient.firstName}`],
    ["DOB", usDate(input.patient.dob)],
    ["MRN", facilityMrn(input.facility, input.patient)],
    ["Date of service", usDate(input.date)],
  ]);
  p.rule();
}

/** One clinical document, one or two pages, with real words in it so the mock classifier has something to read. */
export function clinicalPages(input: ClinicalDocInput): PdfOp[][] {
  const content = contentFor(input);
  const pages: PdfOp[][] = [];
  let p = new PageBuilder();
  docHeader(p, input, content.title);
  for (const [heading, body] of content.sections) {
    if (p.y < 150) {
      pages.push(p.ops);
      p = new PageBuilder();
      docHeader(p, input, `${content.title} (continued)`);
    }
    p.heading(heading);
    p.paragraph(body);
  }
  p.gap(10);
  p.text(`Electronically signed by ${input.author}`, { size: 9, font: "italic" });
  p.muted(`Signed ${usDate(input.date)}`);
  pages.push(p.ops);
  return pages;
}

export function clinicalPdf(input: ClinicalDocInput): Buffer {
  return buildPdf(clinicalPages(input), recordTypeLabel(input.recordType));
}

/** Several documents printed from a paper chart and scanned back in as one PDF. */
export function compiledScanPdf(docs: ClinicalDocInput[], scannedBy: string, scannedOn: string): Buffer {
  const pages = docs.flatMap((d) => clinicalPages(d));
  const total = pages.length;
  const stamped = pages.map((ops, i) => [
    { kind: "rect" as const, x: 0, y: PAGE_H - 22, w: PAGE_W, h: 22, fill: [0.9, 0.9, 0.88] as [number, number, number] },
    { kind: "text" as const, x: 54, y: PAGE_H - 15, text: `SCANNED ${usDate(scannedOn)} - ${scannedBy}`, size: 7.5, font: "mono" as const, color: [0.35, 0.35, 0.35] as [number, number, number] },
    { kind: "text" as const, x: PAGE_W - 130, y: PAGE_H - 15, text: `Page ${i + 1} of ${total}`, size: 7.5, font: "mono" as const, color: [0.35, 0.35, 0.35] as [number, number, number] },
    ...ops.map((op) => (op.kind === "text" ? { ...op, y: op.y - 14 } : op.kind === "rect" ? { ...op, y: op.y - 14 } : { ...op, y1: op.y1 - 14, y2: op.y2 - 14 })),
  ]);
  return buildPdf(stamped, "Scanned medical records");
}

/** Picks a procedure name that fits the doctor's order, so generated records read consistently. */
export function procedureFromOrder(order: string | null | undefined): string {
  const text = (order ?? "").toLowerCase();
  const known: [string, string][] = [
    ["colectomy", "laparoscopic sigmoid colectomy"],
    ["chole", "laparoscopic cholecystectomy"],
    ["gallbladder", "laparoscopic cholecystectomy"],
    ["append", "laparoscopic appendectomy"],
    ["hernia", "open ventral hernia repair with mesh"],
    ["bowel", "small bowel resection"],
    ["cath", "left heart catheterization"],
  ];
  return known.find(([k]) => text.includes(k))?.[1] ?? "exploratory laparotomy";
}
