import Link from "next/link";
import { ChevronRight, Clock, Lock, SearchX } from "lucide-react";
import { PatientSearch } from "@/components/patients/PatientSearch";
import { Card, EmptyState, PageHeader, StatusChip } from "@/components/ui";
import { now } from "@/lib/clock";
import { age, isoDay } from "@/lib/format";
import * as repo from "@/lib/repo";
import { searchPatients, type PatientHit } from "@/lib/search";
import { currentUser } from "@/lib/session";
import { patientName } from "@/lib/workflow";

export default async function PatientsPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q = ""} = await searchParams;
  const user = await currentUser();
  const t = now();
  const hits = searchPatients(q, user.id);
  const mine = hits.filter((h) => h.member);
  const others = hits.filter((h) => !h.member);
  const searching = q.trim().length > 0;

  return (
    <>
      <PageHeader eyebrow={user.unit} title="Patients" subtitle="Find anyone by name, birth date or MRN. You can see charts for patients you're on the care team for."/>
      <div className="mb-6">
        <PatientSearch initialQuery={q} />
      </div>

      {hits.length === 0 ? (
        <Card>
          <EmptyState icon={<SearchX className="size-10"/>} title={`No patients match “${q.trim()}”`}>
            Try just a last name, a birth date like 3/14/1959, or the MRN. Accents and capital letters don&apos;t matter.
          </EmptyState>
        </Card>
      ) : (
        <div className="space-y-6">
          {mine.length > 0 && (
            <section aria-label="On your care team">
              <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink-muted">
                On your care team · {mine.length}
              </h2>
              <Card>
                <ul className="divide-y divide-frost-line">
                  {mine.map((h, i) => (
                    <MemberRow key={h.patient.id} hit={h} index={i} t={t} />
                  ))}
                </ul>
              </Card>
            </section>
          )}

          {others.length > 0 && (
            <section aria-label="Not on your care team">
              <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink-muted">
                {searching ? "Not on your care team": "Other patients on the unit" } · {others.length}
              </h2>
              <Card>
                <ul className="divide-y divide-frost-line">
                  {others.map((h, i) => (
                    <OtherRow key={h.patient.id} hit={h} index={i} />
                  ))}
                </ul>
              </Card>
              <p className="mt-2 flex items-center gap-1.5 text-xs text-ink-muted">
                <Lock className="size-3.5" aria-hidden /> Charts stay private to each care team. Open a patient to ask to join; anyone on their team can approve.
              </p>
            </section>
          )}
        </div>
      )}
    </>
  );
}

function MemberRow({ hit, index, t }: { hit: PatientHit; index: number; t: number }) {
  const p = hit.patient;
  const latest = repo.requestsForPatient(p.id)[0];
  return (
    <li className="animate-stagger" style={{ "--i": Math.min(index, 8) } as React.CSSProperties}>
      <Link href={`/patients/${p.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3.5 transition-colors hover:bg-violet-wash/60">
        <span className="w-14 text-sm font-medium tabular text-ink-muted">{p.room}</span>
        <span className="min-w-[12rem] flex-1">
          <span className="block font-medium text-ink">{patientName(p)}</span>
          <span className="block text-xs text-ink-muted">
            {age(p.dob, t)}y {p.sex} · {p.mrn} · {p.reason}
          </span>
        </span>
        {latest ? <StatusChip status={latest.status} /> : <span className="text-xs text-ink-muted">No requests</span>}
        <ChevronRight className="size-4 text-ink-muted" aria-hidden />
      </Link>
    </li>
  );
}

/** Name and birth date only: enough to confirm it's the right person, not enough to leak the chart. */
function OtherRow({ hit, index }: { hit: PatientHit; index: number }) {
  const p = hit.patient;
  return (
    <li className="animate-stagger" style={{ "--i": Math.min(index, 8) } as React.CSSProperties}>
      <Link href={`/patients/${p.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3.5 transition-colors hover:bg-muted-wash">
        <span className="flex w-14 justify-center text-ink-muted">
          <Lock className="size-4" aria-hidden />
        </span>
        <span className="min-w-[12rem] flex-1">
          <span className="block font-medium text-ink">{patientName(p)}</span>
          <span className="block text-xs text-ink-muted">Born {isoDay(p.dob)}</span>
        </span>
        {hit.pending ? (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-waiting-wash px-2.5 py-0.5 text-xs font-medium text-ink">
            <Clock className="size-3 text-waiting" aria-hidden /> Access requested
          </span>
        ) : (
          <span className="text-sm font-medium text-violet">Request access</span>
        )}
        <ChevronRight className="size-4 text-ink-muted" aria-hidden />
      </Link>
    </li>
  );
}
