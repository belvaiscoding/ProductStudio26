import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { Locked } from "@/components/Locked";
import { ReviewForm } from "@/components/requests/ReviewForm";
import { PageHeader } from "@/components/ui";
import { now } from "@/lib/clock";
import { ago } from "@/lib/format";
import * as repo from "@/lib/repo";
import { currentUser } from "@/lib/session";
import { patientName } from "@/lib/workflow";

export default async function ReviewPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const r = repo.requestById(id);
  if (!r) notFound();
  const user = await currentUser();
  const patient = repo.patientById(r.patientId)!;
  if (!repo.hasAccess(user.id, patient.id)) return <Locked patientLabel={patientName(patient)} team={repo.careTeam(patient.id)} />;
  if (r.status !== "records_sent") redirect(`/requests/${r.id}`);

  const facility = repo.facilityById(r.facilityId)!;
  const docs = repo.receivedDocuments(r.id);
  const segments = repo.segmentsFor(r.id).filter((s) => s.status === "pending");

  return (
    <>
      <Link href={`/requests/${r.id}`} className="mb-3 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800">
        <ChevronLeft className="size-4" /> {r.code}
      </Link>
      <PageHeader
        eyebrow={`${r.code} · from ${facility.name}`}
        title={`Review records for ${patientName(patient)}`}
        subtitle={`${docs.length} file${docs.length === 1 ? "" : "s"} arrived ${ago(r.recordsSentAt!, now())}. Serona suggested a label for each document. Confirm or correct, then file.`}
      />
      <ReviewForm requestId={r.id} items={repo.itemsFor(r.id)} segments={segments} docs={docs} />
    </>
  );
}
