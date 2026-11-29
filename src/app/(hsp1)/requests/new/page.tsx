import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { PageHeader } from "@/components/ui";
import { NewRequestForm } from "@/components/requests/NewRequestForm";
import { now } from "@/lib/clock";
import * as repo from "@/lib/repo";
import { currentUser } from "@/lib/session";
import { patientName } from "@/lib/workflow";

export default async function NewRequestPage({ searchParams }: { searchParams: Promise<{ patient?: string }> }) {
  const { patient } = await searchParams;
  const user = await currentUser();
  const users = repo.users();
  const contacts = repo.allContacts();
  const facilities = repo.directory().map((f) => ({ ...f, contacts: contacts.filter((c) => c.facilityId === f.id) }));
  const patients = repo.patients().map((p) => ({ id: p.id, name: patientName(p), room: p.room, mrn: p.mrn, reason: p.reason, attendingId: p.attendingId, historyNote: p.historyNote }));

  return (
    <div className="mx-auto max-w-3xl">
      <Link href="/" className="mb-3 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800">
        <ChevronLeft className="size-4" /> Requests
      </Link>
      <PageHeader title="New records request" subtitle="Copy the doctor's order, pick a verified hospital, attach the signed form. Serona handles the rest." />
      <NewRequestForm
        patients={patients}
        doctors={users.filter((u) => u.role === "doctor")}
        nurses={users.filter((u) => u.role === "nurse")}
        facilities={facilities}
        today={new Date(now()).toISOString().slice(0, 10)}
        initialPatientId={patient && repo.patientById(patient) ? patient : ""}
        currentUserId={user.id}
      />
    </div>
  );
}
