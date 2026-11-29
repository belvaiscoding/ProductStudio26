import * as repo from "./repo";
import type { Patient } from "./types";

export interface PatientHit {
  patient: Patient;
  /** On the care team: full chart. Otherwise only name and DOB are shown, with a way to request access. */
  member: boolean;
  /** This user already asked to join and nobody has decided yet. */
  pending: boolean;
}

/** "1959-03-14" to every way a nurse might type it, so "3/14/59" and "03-14-1959" both land. */
function dobForms(iso: string): string[] {
  const [y, m, d] = iso.split("-");
  const mm = String(Number(m));
  const dd = String(Number(d));
  return [iso, `${m}/${d}/${y}`, `${mm}/${dd}/${y}`, `${m}-${d}-${y}`, `${mm}/${dd}/${y.slice(2)}`, `${m}${d}${y}`];
}

function haystack(p: Patient): string {
  return [p.firstName, p.lastName, `${p.firstName} ${p.lastName}`, `${p.lastName}, ${p.firstName}`, p.mrn, ...dobForms(p.dob)].join(" ").toLowerCase();
}

const fold = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/**
 * Every whitespace-separated token must appear somewhere in the patient's name, MRN or birth date.
 * Accents are ignored (Lucia finds Lucía). An empty query returns everyone.
 */
export function searchPatients(query: string, userId: string): PatientHit[] {
  const tokens = fold(query).split(/[\s,]+/).filter(Boolean);
  const mine = repo.accessiblePatientIds(userId);
  const hits = repo
    .patients()
    .filter((p) => {
      const text = fold(haystack(p));
      return tokens.every((t) => text.includes(t));
    })
    .map<PatientHit>((patient) => {
      const member = mine.has(patient.id);
      const latest = member ? undefined : repo.latestAccessRequest(userId, patient.id);
      return { patient, member, pending: latest?.status === "pending" };
    });
  return hits.sort((a, b) => Number(b.member) - Number(a.member) || a.patient.lastName.localeCompare(b.patient.lastName));
}
