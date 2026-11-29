import { clinicalPdf, compiledScanPdf, procedureFromOrder, umrfPdf, type ClinicalDocInput } from "./pdf/templates";
import { recordTypeLabel } from "./recordTypes";
import type { Facility, Patient, RecordRequest, RequestItem } from "./types";
import type { UploadedFile } from "./workflow";

const HOME_FAX = "(217) 555-0142";

const AUTHORS: Record<string, string[]> = {
  default: ["Dr. Alan Whitaker, MD", "Dr. Sofia Marchetti, MD", "Dr. Kwame Asante, MD"],
};

function author(facility: Pick<Facility, "name">, recordType: string) {
  const list = AUTHORS.default;
  const i = [...(facility.name + recordType)].reduce((a, c) => a + c.charCodeAt(0), 0) % list.length;
  return list[i];
}

function isoDate(ms: number) {
  return new Date(ms).toISOString().slice(0, 10);
}

/** A believable date inside the requested window, leaning toward the recent end. */
export function dateWithin(item: Pick<RequestItem, "dateFrom" | "dateTo">, today: number): string {
  const from = Date.parse(item.dateFrom);
  const to = Math.min(Date.parse(item.dateTo), today - 7 * 86_400_000);
  const t = from + (Math.max(to, from) - from) * 0.62;
  return isoDate(t);
}

export function sampleUmrf(input: {
  patient: Patient;
  home: Facility;
  releaseFrom: Facility;
  items: { recordType: string; dateFrom: string; dateTo: string; note?: string | null }[];
  orderingDoctor: string;
  witness: string;
  signedOn: number;
}): UploadedFile {
  const bytes = umrfPdf({
    patient: input.patient,
    requester: { name: input.home.name, address: input.home.address, unit: input.patient.unit, fax: HOME_FAX },
    releaseFrom: input.releaseFrom,
    items: input.items,
    orderingDoctor: input.orderingDoctor,
    witness: input.witness,
    signedOn: isoDate(input.signedOn),
  });
  return { bytes, filename: `UMRF_signed_${input.patient.lastName}.pdf`, mimeType: "application/pdf" };
}

function camel(label: string) {
  return label.replace(/&/g, "and").split(/\s+/).map((w) => w[0].toUpperCase() + w.slice(1)).join("");
}

function docInputs(request: RecordRequest, patient: Patient, facility: Facility, items: RequestItem[], today: number): ClinicalDocInput[] {
  const procedure = procedureFromOrder(`${request.orderNote ?? ""} ${patient.historyNote ?? ""}`);
  return items.map((item) => ({
    recordType: item.recordType,
    facility,
    patient,
    date: dateWithin(item, today),
    procedure,
    note: item.note,
    author: author(facility, item.recordType),
  }));
}

/**
 * Generates what HSP2 might send back for a request: either one scanned PDF of paper-chart pages,
 * or one electronic file per document.
 */
export function sampleRecordFiles(
  request: RecordRequest,
  patient: Patient,
  facility: Facility,
  items: RequestItem[],
  layout: "compiled" | "electronic",
  today: number,
): UploadedFile[] {
  const inputs = docInputs(request, patient, facility, items, today);
  const short = facility.shortName.replace(/[^a-zA-Z]/g, "");
  if (layout === "compiled") {
    const bytes = compiledScanPdf(inputs, `${facility.shortName} HIM`, isoDate(today));
    return [{ bytes, filename: `${short}_MedicalRecords_Scan_${patient.lastName}.pdf`, mimeType: "application/pdf" }];
  }
  return inputs.map((input) => ({
    bytes: clinicalPdf(input),
    filename: `${short}_${camel(recordTypeLabel(input.recordType))}_${input.date}.pdf`,
    mimeType: "application/pdf",
  }));
}
