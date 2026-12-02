import { insert, run, setSetting } from "./index";
import { MockClassifier } from "../classifier/mock";
import { clinicalPdf, compiledScanPdf } from "../pdf/templates";
import { sampleUmrf } from "../samples";
import * as repo from "../repo";
import { createRequest, dispatch, fileRecords, flagRequest, grantAccess, markOpened, recordSubmission, type IncomingFile } from "../workflow";
import type { Patient, User } from "../types";

// Local rather than imported: db/index -> seed -> clock -> db/index is a cycle, so module-level imports may be uninitialized here.
const HOUR = 3_600_000;
const DAY = 24 * HOUR;

const USERS: User[] = [
  { id: "u-dana", name: "Dana Brooks", role: "uc", title: "Unit Clerk", unit: "5 West", email: "dana.brooks@mercyridge.org", initials: "DB" },
  { id: "u-sam", name: "Sam Kim", role: "uc", title: "Unit Clerk (nights)", unit: "5 West", email: "sam.kim@mercyridge.org", initials: "SK" },
  { id: "u-marcus", name: "Marcus Lee, RN", role: "nurse", title: "Registered Nurse", unit: "5 West", email: "marcus.lee@mercyridge.org", initials: "ML" },
  { id: "u-jules", name: "Jules Ortiz, RN", role: "nurse", title: "Charge Nurse", unit: "5 West", email: "jules.ortiz@mercyridge.org", initials: "JO" },
  { id: "u-raman", name: "Dr. Priya Raman", role: "doctor", title: "Hospitalist", unit: "Hospital Medicine", email: "priya.raman@mercyridge.org", initials: "PR" },
  { id: "u-hart", name: "Dr. Owen Hart", role: "doctor", title: "General Surgery", unit: "Surgery", email: "owen.hart@mercyridge.org", initials: "OH" },
];

export function seedDatabase() {
  const T = Date.now();
  const ago = (hours: number) => T - hours * HOUR;
  const day = (ms: number) => new Date(ms).toISOString().slice(0, 10);

  setSetting("clockOffsetMs", "0");
  setSetting("openWindowHours", "4");
  setSetting("responseWindowHours", "24");
  setSetting("failNextSend", "0");

  for (const u of USERS) insert("users", { ...u });

  const verified = T - 41 * DAY;
  const facilities = [
    { id: "f-mercy", name: "Mercy Ridge Medical Center", shortName: "Mercy Ridge", city: "Springfield", state: "IL", kind: "Acute care hospital", address: "1200 Ridge Ave, Springfield, IL 62704", isHome: 1 },
    { id: "f-stagnes", name: "St. Agnes Regional Hospital", shortName: "St. Agnes", city: "Springfield", state: "IL", kind: "Acute care hospital", address: "800 N Fifth St, Springfield, IL 62702", isHome: 0 },
    { id: "f-lakeshore", name: "Lakeshore Heart Institute", shortName: "Lakeshore Heart", city: "Peoria", state: "IL", kind: "Cardiology specialty hospital", address: "45 Lakeshore Dr, Peoria, IL 61602", isHome: 0 },
    { id: "f-briar", name: "Briar Valley Surgical Center", shortName: "Briar Valley", city: "Decatur", state: "IL", kind: "Ambulatory surgery center", address: "3100 Briar Valley Rd, Decatur, IL 62521", isHome: 0 },
    { id: "f-northgate", name: "Northgate Family Clinic", shortName: "Northgate", city: "Champaign", state: "IL", kind: "Primary care clinic", address: "410 Northgate Blvd, Champaign, IL 61820", isHome: 0 },
    { id: "f-hollis", name: "Hollis Memorial Hospital", shortName: "Hollis Memorial", city: "Bloomington", state: "IL", kind: "Acute care hospital", address: "17 Hollis Pkwy, Bloomington, IL 61701", isHome: 0 },
    { id: "f-riverside", name: "Riverside Imaging Associates", shortName: "Riverside Imaging", city: "Urbana", state: "IL", kind: "Outpatient imaging", address: "92 River St, Urbana, IL 61801", isHome: 0 },
    { id: "f-cedar", name: "Cedar Point Medical Group", shortName: "Cedar Point", city: "Jacksonville", state: "IL", kind: "Multi-specialty clinic", address: "5 Cedar Point Ct, Jacksonville, IL 62650", isHome: 0 },
  ];
  for (const f of facilities) insert("facilities", { ...f, verifiedAt: verified });

  const contacts = [
    ["c-janelle", "f-stagnes", "Janelle Nguyen", "Release of Information Specialist", "Health Information Mgmt", "jnguyen@stagnes.org", "(217) 555-0188", 1],
    ["c-carlos", "f-stagnes", "Carlos Medina", "Unit Clerk", "4 North Surgical", "cmedina@stagnes.org", "(217) 555-0161", 0],
    ["c-stagnes-roi", "f-stagnes", "HIM Records Desk", "Shared inbox", "Health Information Mgmt", "roi@stagnes.org", "(217) 555-0100", 0],
    ["c-ben", "f-lakeshore", "Ben Adler", "HIM Coordinator", "Medical Records", "badler@lakeshoreheart.org", "(309) 555-0123", 1],
    ["c-maya", "f-lakeshore", "Maya Torres", "Unit Clerk", "Cath Lab", "mtorres@lakeshoreheart.org", "(309) 555-0177", 0],
    ["c-briar-records", "f-briar", "Medical Records", "Shared inbox", "Medical Records", "records@briarvalley.org", "(217) 555-0199", 1],
    ["c-kendra", "f-briar", "Kendra Ross", "Records Supervisor", "Medical Records", "kross@briarvalley.org", "(217) 555-0145", 0],
    ["c-ana", "f-northgate", "Ana Ruiz", "Records & Front Office Lead", "Front Office", "aruiz@northgate.org", "(217) 555-0112", 1],
    ["c-renee", "f-hollis", "Renee Park", "HIM Specialist", "Health Information Mgmt", "rpark@hollis.org", "(309) 555-0150", 1],
    ["c-derek", "f-hollis", "Derek Shaw", "Unit Clerk", "3 East Medical", "dshaw@hollis.org", "(309) 555-0156", 0],
    ["c-tom", "f-riverside", "Tom Becker", "Imaging Records", "Film Library", "tbecker@riversideimaging.org", "(217) 555-0130", 1],
    ["c-lena", "f-cedar", "Lena Fischer", "Medical Records", "Records", "lfischer@cedarpoint.org", "(217) 555-0108", 1],
  ] as const;
  for (const [id, facilityId, name, title, department, email, phone, isPrimary] of contacts) {
    insert("contacts", { id, facilityId, name, title, department, email, phone, isPrimary, verifiedAt: verified });
  }

  const patients: Patient[] = [
    { id: "p-whitfield", mrn: "MR-204318", firstName: "Eleanor", lastName: "Whitfield", dob: "1959-03-14", sex: "F", room: "512", unit: "5 West", admittedAt: ago(31), reason: "Small bowel obstruction", attendingId: "u-raman", historyNote: "Laparoscopic sigmoid colectomy at St. Agnes, 2023"},
    { id: "p-osei", mrn: "MR-198842", firstName: "Raymond", lastName: "Osei", dob: "1968-07-22", sex: "M", room: "508", unit: "5 West", admittedAt: ago(14), reason: "Chest pain, rule out ACS", attendingId: "u-raman", historyNote: "Cardiac cath at Lakeshore Heart Institute, 2024"},
    { id: "p-fernandez", mrn: "MR-211507", firstName: "Lucía", lastName: "Fernández", dob: "1982-11-02", sex: "F", room: "520", unit: "5 West", admittedAt: ago(9), reason: "Acute pancreatitis", attendingId: "u-raman", historyNote: "Laparoscopic cholecystectomy at Briar Valley, 2021"},
    { id: "p-banks", mrn: "MR-187260", firstName: "Theodore", lastName: "Banks", dob: "1954-01-30", sex: "M", room: "503", unit: "5 West", admittedAt: ago(40), reason: "Heart failure exacerbation", attendingId: "u-raman", historyNote: "Followed at Northgate Family Clinic"},
    { id: "p-liu", mrn: "MR-215033", firstName: "Grace", lastName: "Liu", dob: "1991-05-09", sex: "F", room: "516", unit: "5 West", admittedAt: ago(52), reason: "Post-op wound infection", attendingId: "u-hart", historyNote: "Laparoscopic appendectomy at St. Agnes, Oct 2026"},
    { id: "p-jensen", mrn: "MR-176904", firstName: "Harold", lastName: "Jensen", dob: "1945-09-18", sex: "M", room: "510", unit: "5 West", admittedAt: ago(80), reason: "Fall with head strike", attendingId: "u-raman", historyNote: "Admitted to Hollis Memorial, March 2026"},
    { id: "p-vega", mrn: "MR-219876", firstName: "Marisol", lastName: "Vega", dob: "1974-02-17", sex: "F", room: "518", unit: "5 West", admittedAt: ago(6), reason: "Abdominal pain, possible incisional hernia", attendingId: "u-raman", historyNote: "Open abdominal surgery at St. Agnes, about 2021"},
    { id: "p-rahman", mrn: "MR-220114", firstName: "Nadia", lastName: "Rahman", dob: "1988-04-03", sex: "F", room: "505", unit: "5 West", admittedAt: ago(58), reason: "Acute cholecystitis", attendingId: "u-hart", historyNote: "Laparoscopic appendectomy at Cedar Point, May 2024"},
    { id: "p-pruitt", mrn: "MR-181377", firstName: "Walter", lastName: "Pruitt", dob: "1950-12-08", sex: "M", room: "507", unit: "5 West", admittedAt: ago(26), reason: "COPD exacerbation", attendingId: "u-raman", historyNote: "Pulmonology follow-up at Hollis Memorial"},
    { id: "p-okafor", mrn: "MR-222481", firstName: "Amara", lastName: "Okafor", dob: "1996-08-21", sex: "F", room: "511", unit: "5 West", admittedAt: ago(19), reason: "Diabetic ketoacidosis", attendingId: "u-raman", historyNote: "Type 1 diabetes, followed at Northgate Family Clinic"},
    { id: "p-calloway", mrn: "MR-190652", firstName: "Dennis", lastName: "Calloway", dob: "1963-06-11", sex: "M", room: "513", unit: "5 West", admittedAt: ago(33), reason: "Cellulitis, left leg", attendingId: "u-raman", historyNote: "Vein stripping at Briar Valley, 2022"},
    { id: "p-tran", mrn: "MR-216309", firstName: "Priscilla", lastName: "Tran", dob: "1979-10-27", sex: "F", room: "514", unit: "5 West", admittedAt: ago(12), reason: "Pyelonephritis", attendingId: "u-raman", historyNote: null},
    { id: "p-mackenzie", mrn: "MR-173920", firstName: "Gordon", lastName: "Mackenzie", dob: "1948-02-05", sex: "M", room: "515", unit: "5 West", admittedAt: ago(21), reason: "Atrial fibrillation with rapid rate", attendingId: "u-raman", historyNote: "Ablation at Lakeshore Heart Institute, 2023"},
    { id: "p-haddad", mrn: "MR-208845", firstName: "Yasmin", lastName: "Haddad", dob: "1985-01-19", sex: "F", room: "517", unit: "5 West", admittedAt: ago(70), reason: "Small bowel resection, recovering", attendingId: "u-hart", historyNote: "Crohn's disease, followed at St. Agnes"},
    { id: "p-ibarra", mrn: "MR-195538", firstName: "Leonard", lastName: "Ibarra", dob: "1957-09-30", sex: "M", room: "519", unit: "5 West", admittedAt: ago(15), reason: "Community-acquired pneumonia", attendingId: "u-raman", historyNote: null},
    { id: "p-whitcomb", mrn: "MR-168204", firstName: "Josephine", lastName: "Whitcomb", dob: "1939-11-14", sex: "F", room: "521", unit: "5 West", admittedAt: ago(46), reason: "Hip fracture, post-op day 2", attendingId: "u-hart", historyNote: "Lives at Cedar Point senior residence"},
    { id: "p-beaumont", mrn: "MR-212960", firstName: "Andre", lastName: "Beaumont", dob: "1972-03-26", sex: "M", room: "522", unit: "5 West", admittedAt: ago(8), reason: "Cirrhosis with GI bleed", attendingId: "u-raman", historyNote: "Hepatology at Hollis Memorial"},
    { id: "p-zhou", mrn: "MR-224017", firstName: "Mei-Ling", lastName: "Zhou", dob: "1993-07-04", sex: "F", room: "523", unit: "5 West", admittedAt: ago(5), reason: "Acute appendicitis", attendingId: "u-hart", historyNote: null},
    { id: "p-oyelaran", mrn: "MR-199173", firstName: "Samuel", lastName: "Oyelaran", dob: "1966-05-16", sex: "M", room: "524", unit: "5 West", admittedAt: ago(11), reason: "Chest pain, observation", attendingId: "u-raman", historyNote: "Stress test at Lakeshore Heart Institute, 2025"},
    { id: "p-lindqvist", mrn: "MR-185726", firstName: "Beatrice", lastName: "Lindqvist", dob: "1952-08-09", sex: "F", room: "525", unit: "5 West", admittedAt: ago(38), reason: "Syncope, work-up in progress", attendingId: "u-raman", historyNote: null},
  ];
  for (const p of patients) insert("patients", { ...p });
  const P = Object.fromEntries(patients.map((p) => [p.id, p])) as Record<string, Patient>;
  const U = Object.fromEntries(USERS.map((u) => [u.id, u])) as Record<string, User>;
  const home = repo.homeFacility();

  const umrf = (patientId: string, facilityId: string, items: { recordType: string; dateFrom: string; dateTo: string; note?: string }[], doctorId: string, at: number) => ({
    ...sampleUmrf({
      patient: P[patientId],
      home,
      releaseFrom: repo.facilityById(facilityId)!,
      items,
      orderingDoctor: U[doctorId].name,
      witness: "Marcus Lee, RN",
      signedOn: at,
    }),
    source: "camera" as const,
  });

  const classifier = new MockClassifier();
  const classify = (files: IncomingFile[]) => files.map((file) => ({ file, result: classifier.classifySync(file) }));
  const pdf = (filename: string, bytes: Buffer): IncomingFile => ({ filename, bytes, mimeType: "application/pdf", source: "hsp2"});
  const fileAll = (requestId: string, by: User, at: number, overrides: Record<string, string> = {}) =>
    fileRecords(
      requestId,
      repo.segmentsFor(requestId).map((s) => ({ segmentId: s.id, recordType: overrides[s.recordType] ?? s.recordType, documentDate: s.documentDate })),
      by,
      { at },
    );

  // Harold Jensen: filed 2 days ago with a gap; Dr. Raman flagged it this afternoon.
  const jensenItems = [
    { recordType: "discharge_summary", dateFrom: "2026-01-01", dateTo: day(T), note: "March 2026 admission"},
    { recordType: "imaging_report", dateFrom: "2026-01-01", dateTo: day(T), note: "CT head"},
    { recordType: "medication_list", dateFrom: "2026-06-01", dateTo: day(T) },
  ];
  const jensenReq = createRequest(
    { patientId: "p-jensen", facilityId: "f-hollis", contactId: "c-renee", orderingDoctorId: "u-raman", nurseId: "u-jules", orderNote: "Recent fall history: need March 2026 Hollis admission records incl. CT head.", items: jensenItems, umrf: umrf("p-jensen", "f-hollis", jensenItems, "u-raman", ago(74)) },
    U["u-dana"],
    { at: ago(74), send: true },
  );
  const jensen = repo.requestById(jensenReq)!;
  markOpened(jensen.token, { at: ago(69) });
  const hollis = repo.facilityById("f-hollis")!;
  recordSubmission(
    jensen.token,
    classify([
      pdf("Hollis_DischargeSummary_2026-03-19.pdf", clinicalPdf({ recordType: "discharge_summary", facility: hollis, patient: P["p-jensen"], date: "2026-03-19", procedure: "observation for syncope", note: "Syncope with fall", author: "Dr. Sofia Marchetti, MD"})),
      pdf("Hollis_Medications_2026-09-02.pdf", clinicalPdf({ recordType: "medication_list", facility: hollis, patient: P["p-jensen"], date: "2026-09-02", procedure: "", author: "Dr. Sofia Marchetti, MD"})),
    ]),
    { name: "Renee Park", note: "CT images are on the PACS share; report should follow from radiology."},
    { at: ago(52) },
  );
  fileAll(jensenReq, U["u-dana"], ago(50));
  grantAccess("p-jensen", "u-marcus", null, { at: ago(74) });
  grantAccess("p-jensen", "u-sam", null, { at: ago(74) });

  // Grace Liu: paper chart scanned into one PDF; pathology never came back.
  const liuItems = [
    { recordType: "operative_report", dateFrom: "2026-09-01", dateTo: day(T), note: "Appendectomy, Oct 2026"},
    { recordType: "discharge_summary", dateFrom: "2026-09-01", dateTo: day(T) },
    { recordType: "pathology_report", dateFrom: "2026-09-01", dateTo: day(T) },
  ];
  const liuReq = createRequest(
    { patientId: "p-liu", facilityId: "f-stagnes", contactId: "c-carlos", orderingDoctorId: "u-hart", nurseId: "u-marcus", orderNote: "Recent appendectomy at St. Agnes: op report, path, discharge summary.", items: liuItems, umrf: umrf("p-liu", "f-stagnes", liuItems, "u-hart", ago(47)) },
    U["u-dana"],
    { at: ago(47), send: true },
  );
  const liu = repo.requestById(liuReq)!;
  markOpened(liu.token, { at: ago(31) });
  const stAgnes = repo.facilityById("f-stagnes")!;
  const appy = "laparoscopic appendectomy";
  recordSubmission(
    liu.token,
    classify([
      pdf(
 "StAgnes_chart_scan_0193.pdf",
        compiledScanPdf(
          [
            { recordType: "operative_report", facility: stAgnes, patient: P["p-liu"], date: "2026-10-21", procedure: appy, author: "Dr. Kwame Asante, MD"},
            { recordType: "discharge_summary", facility: stAgnes, patient: P["p-liu"], date: "2026-10-23", procedure: appy, author: "Dr. Kwame Asante, MD"},
            { recordType: "anesthesia_record", facility: stAgnes, patient: P["p-liu"], date: "2026-10-21", procedure: appy, author: "Dr. Helen Brandt, MD"},
          ],
 "St. Agnes 4 North",
          day(ago(23)),
        ),
      ),
    ]),
    { name: "Carlos Medina", note: "Printed from the paper chart. Pathology is handled by a separate department."},
    { at: ago(23) },
  );
  fileAll(liuReq, U["u-marcus"], ago(21.5));
  grantAccess("p-liu", "u-raman", null, { at: ago(47) });
  grantAccess("p-liu", "u-jules", null, { at: ago(47) });

  // Theodore Banks: electronic records arrived an hour ago and are waiting for label review.
  const banksItems = [
    { recordType: "medication_list", dateFrom: "2026-01-01", dateTo: day(T) },
    { recordType: "lab_results", dateFrom: "2026-06-01", dateTo: day(T), note: "BNP, CMP"},
    { recordType: "progress_notes", dateFrom: "2026-01-01", dateTo: day(T) },
  ];
  const banksReq = createRequest(
    { patientId: "p-banks", facilityId: "f-northgate", contactId: "c-ana", orderingDoctorId: "u-raman", nurseId: "u-marcus", orderNote: "PCP records: current meds, recent labs, last visit notes.", items: banksItems, umrf: umrf("p-banks", "f-northgate", banksItems, "u-raman", ago(27)) },
    U["u-dana"],
    { at: ago(27), send: true },
  );
  const banks = repo.requestById(banksReq)!;
  markOpened(banks.token, { at: ago(21) });
  const northgate = repo.facilityById("f-northgate")!;
  recordSubmission(
    banks.token,
    classify([
      pdf("Northgate_MedicationList_2026-10-14.pdf", clinicalPdf({ recordType: "medication_list", facility: northgate, patient: P["p-banks"], date: "2026-10-14", procedure: "", author: "Dr. Alan Whitaker, MD"})),
      pdf("scan_0042.pdf", clinicalPdf({ recordType: "lab_results", facility: northgate, patient: P["p-banks"], date: "2026-10-09", procedure: "", author: "Dr. Alan Whitaker, MD"})),
      pdf("Northgate_visit_2026-10-14.pdf", clinicalPdf({ recordType: "progress_notes", facility: northgate, patient: P["p-banks"], date: "2026-10-14", procedure: "", author: "Dr. Alan Whitaker, MD"})),
    ]),
    { name: "Ana Ruiz", note: "" },
    { at: ago(0.9) },
  );
  grantAccess("p-banks", "u-sam", null, { at: ago(27) });

  // Eleanor Whitfield: St. Agnes opened it this morning and is pulling the chart.
  const whitfieldItems = [
    { recordType: "operative_report", dateFrom: "2023-01-01", dateTo: "2023-12-31", note: "Sigmoid colectomy"},
    { recordType: "pathology_report", dateFrom: "2023-01-01", dateTo: "2023-12-31"},
    { recordType: "discharge_summary", dateFrom: "2023-01-01", dateTo: "2023-12-31"},
    { recordType: "imaging_report", dateFrom: "2024-01-01", dateTo: day(T), note: "CT abdomen/pelvis"},
  ];
  const whitfieldReq = createRequest(
    { patientId: "p-whitfield", facilityId: "f-stagnes", contactId: "c-janelle", orderingDoctorId: "u-raman", nurseId: "u-marcus", orderNote: "Prior abdominal surgery (sigmoid colectomy, 2023): op report, path, discharge summary, any CT A/P.", items: whitfieldItems, umrf: umrf("p-whitfield", "f-stagnes", whitfieldItems, "u-raman", ago(10.2)) },
    U["u-dana"],
    { at: ago(10.2), send: true },
  );
  markOpened(repo.requestById(whitfieldReq)!.token, { at: ago(3.1) });
  grantAccess("p-whitfield", "u-jules", null, { at: ago(10.2) });

  // Raymond Osei: sent this morning, nobody has opened it. Crosses the 4h window on first load.
  const oseiItems = [
    { recordType: "cardiology_report", dateFrom: "2024-01-01", dateTo: day(T), note: "Most recent cath and echo"},
    { recordType: "discharge_summary", dateFrom: "2024-01-01", dateTo: day(T) },
    { recordType: "medication_list", dateFrom: "2026-01-01", dateTo: day(T) },
  ];
  createRequest(
    { patientId: "p-osei", facilityId: "f-lakeshore", contactId: "c-ben", orderingDoctorId: "u-raman", nurseId: "u-marcus", orderNote: "Cardiac history: 2024 cath at Lakeshore, last echo, current meds.", items: oseiItems, umrf: umrf("p-osei", "f-lakeshore", oseiItems, "u-raman", ago(6.5)) },
    U["u-dana"],
    { at: ago(6.5), send: true },
  );

  // Dr. Raman flags Harold's set: the CT head report is missing. A follow-up is drafted for Dana.
  const jensenImaging = repo.itemsFor(jensenReq).find((i) => i.recordType === "imaging_report")!;
  flagRequest(jensenReq, { type: "need_more", itemIds: [jensenImaging.id], extraItems: [], note: "CT head report from the March admission is missing. Images alone aren't enough."}, U["u-raman"], { at: ago(2) });

  // Lucía Fernández: sent 50 minutes ago to Briar Valley's shared inbox and bounced.
  const fernandezItems = [
    { recordType: "operative_report", dateFrom: "2020-01-01", dateTo: "2022-12-31", note: "Laparoscopic cholecystectomy"},
    { recordType: "pathology_report", dateFrom: "2020-01-01", dateTo: "2022-12-31"},
  ];
  const fernandezReq = createRequest(
    { patientId: "p-fernandez", facilityId: "f-briar", contactId: "c-briar-records", orderingDoctorId: "u-raman", nurseId: "u-jules", orderNote: "Prior cholecystectomy at Briar Valley: op report and pathology.", items: fernandezItems, umrf: umrf("p-fernandez", "f-briar", fernandezItems, "u-raman", ago(0.8)) },
    U["u-dana"],
    { at: ago(0.8) },
  );
  setSetting("failNextSend", "1");
  dispatch(fernandezReq, U["u-dana"], "initial", { at: ago(0.8) });

  // Nadia Rahman: Cedar Point sent an unrelated lab panel and never sent the pathology report.
  const rahmanItems = [
    { recordType: "operative_report", dateFrom: "2024-01-01", dateTo: "2024-12-31", note: "Appendectomy, May 2024"},
    { recordType: "pathology_report", dateFrom: "2024-01-01", dateTo: "2024-12-31"},
  ];
  const rahmanReq = createRequest(
    { patientId: "p-rahman", facilityId: "f-cedar", contactId: "c-lena", orderingDoctorId: "u-hart", nurseId: "u-marcus", orderNote: "Prior appendectomy at Cedar Point: op report and pathology.", items: rahmanItems, umrf: umrf("p-rahman", "f-cedar", rahmanItems, "u-hart", ago(30)) },
    U["u-dana"],
    { at: ago(30), send: true },
  );
  markOpened(repo.requestById(rahmanReq)!.token, { at: ago(27) });
  const cedar = repo.facilityById("f-cedar")!;
  recordSubmission(
    repo.requestById(rahmanReq)!.token,
    classify([
      pdf("CedarPoint_OpReport_2024-05-12.pdf", clinicalPdf({ recordType: "operative_report", facility: cedar, patient: P["p-rahman"], date: "2024-05-12", procedure: "laparoscopic appendectomy", author: "Dr. Alan Whitaker, MD"})),
      pdf("CedarPoint_Labs_2024-05-11.pdf", clinicalPdf({ recordType: "lab_results", facility: cedar, patient: P["p-rahman"], date: "2024-05-11", procedure: "", author: "Dr. Sofia Marchetti, MD"})),
    ]),
    { name: "Lena Fischer", note: "" },
    { at: ago(22) },
  );
  fileAll(rahmanReq, U["u-dana"], ago(20));

  // Everyone else on the unit: a full census. Dana, Sam and the nurses see most of them; a few belong to other teams.
  const census: [string, string[]][] = [
    ["p-rahman", ["u-dana", "u-sam", "u-marcus"]],
    ["p-pruitt", ["u-dana", "u-marcus"]],
    ["p-okafor", ["u-dana", "u-jules"]],
    ["p-calloway", ["u-dana", "u-sam", "u-marcus"]],
    ["p-tran", ["u-dana", "u-jules"]],
    ["p-mackenzie", ["u-dana", "u-marcus"]],
    ["p-haddad", ["u-dana", "u-sam", "u-jules"]],
    ["p-ibarra", ["u-jules"]],
    ["p-whitcomb", ["u-marcus"]],
    ["p-beaumont", ["u-jules"]],
    ["p-zhou", ["u-marcus"]],
    ["p-oyelaran", ["u-jules"]],
    ["p-lindqvist", ["u-marcus"]],
  ];
  for (const [patientId, team] of census) {
    for (const userId of [P[patientId].attendingId, ...team]) grantAccess(patientId, userId, null, { at: P[patientId].admittedAt });
  }

  // Marisol Vega has no request yet.
  for (const userId of ["u-dana", "u-raman", "u-marcus"]) grantAccess("p-vega", userId, null, { at: ago(6) });

  run("UPDATE notifications SET readAt = at WHERE at < :cutoff", { cutoff: ago(3) });
}
