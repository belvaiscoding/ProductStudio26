import Link from "next/link";
import { ChevronRight, Lock } from "lucide-react";
import { Card, PageHeader, StatusChip } from "@/components/ui";
import { now } from "@/lib/clock";
import { age } from "@/lib/format";
import * as repo from "@/lib/repo";
import { currentUser } from "@/lib/session";
import { patientName } from "@/lib/workflow";

export default async function PatientsPage() {
  const user = await currentUser();
  const mine = repo.accessiblePatientIds(user.id);
  const t = now();

  return (
    <>
      <PageHeader eyebrow={user.unit} title="Patients" subtitle="Outside records live on each patient's page, checked against what was ordered." />
      <Card>
        <ul className="divide-y divide-slate-100">
          {repo.patients().map((p) => {
            const access = mine.has(p.id);
            const latest = repo.requestsForPatient(p.id)[0];
            return (
              <li key={p.id}>
                <Link href={`/patients/${p.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3.5 hover:bg-slate-50">
                  <span className="w-14 text-sm font-medium tabular text-slate-500">{p.room}</span>
                  <span className="min-w-[12rem] flex-1">
                    <span className="flex items-center gap-1.5 font-medium text-slate-900">
                      {patientName(p)} {!access && <Lock className="size-3.5 text-slate-400" aria-label="Not on care team" />}
                    </span>
                    <span className="block text-xs text-slate-500">
                      {age(p.dob, t)}y {p.sex} · {p.mrn} · {p.reason}
                    </span>
                  </span>
                  {access && latest ? <StatusChip status={latest.status} /> : !access ? <span className="text-xs text-slate-400">Not on care team</span> : <span className="text-xs text-slate-400">No requests</span>}
                  <ChevronRight className="size-4 text-slate-300" />
                </Link>
              </li>
            );
          })}
        </ul>
      </Card>
    </>
  );
}
