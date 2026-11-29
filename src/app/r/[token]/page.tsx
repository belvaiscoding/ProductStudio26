import { CheckCircle2, FileText, LinkIcon } from "lucide-react";
import { DocPreview } from "@/components/DocPreview";
import { Hsp2Upload, MarkOpened } from "@/components/hsp2/Hsp2Upload";
import { Card, CardHeader, VerifiedBadge, buttonClass } from "@/components/ui";
import { now } from "@/lib/clock";
import { age, dateTime, isoDay, range } from "@/lib/format";
import { recordTypeLabel } from "@/lib/recordTypes";
import * as repo from "@/lib/repo";
import { patientName } from "@/lib/workflow";

export default async function SecureLinkPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const r = repo.requestByToken(token);
  if (!r) {
    return (
      <Card className="mx-auto max-w-md p-8 text-center">
        <LinkIcon className="mx-auto size-8 text-slate-300" />
        <h1 className="mt-3 font-semibold text-slate-900">This link isn&apos;t valid</h1>
        <p className="mt-1 text-sm text-slate-500">It may have been replaced by a newer request. Check your email for the latest link.</p>
      </Card>
    );
  }

  const t = now();
  const home = repo.homeFacility();
  const patient = repo.patientById(r.patientId)!;
  const facility = repo.facilityById(r.facilityId)!;
  const contact = repo.contactById(r.contactId)!;
  const items = repo.itemsFor(r.id);
  const umrf = r.umrfDocumentId ? repo.documentById(r.umrfDocumentId) : undefined;
  const requester = repo.userById(r.createdById);
  const doctor = repo.userById(r.orderingDoctorId);
  const done = r.status === "records_sent" || r.status === "filed";
  const sent = repo.receivedDocuments(r.id);

  return (
    <>
      <MarkOpened token={token} />
      <div className="mb-6">
        <p className="text-sm text-slate-500">
          For {contact.name} · {facility.name}
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">Records request from {home.name}</h1>
        <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-slate-500">
          <VerifiedBadge label="Verified requester" /> {requester?.name}, {requester?.title} · {r.code} · sent {dateTime(r.lastSentAt ?? r.createdAt)}
        </p>
      </div>

      {done && (
        <Card className="mb-6 overflow-hidden">
          <div className="flex items-start gap-3 bg-emerald-50 px-5 py-4">
            <CheckCircle2 className="mt-0.5 size-6 shrink-0 text-emerald-600" />
            <div>
              <p className="font-semibold text-emerald-900">Records sent. Thank you{r.hsp2SenderName ? `, ${r.hsp2SenderName.split(" ")[0]}` : ""}.</p>
              <p className="text-sm text-emerald-800">
                {sent.length} file{sent.length === 1 ? "" : "s"} delivered to {home.shortName} {r.recordsSentAt && dateTime(r.recordsSentAt)}. No fax confirmation sheet needed.
              </p>
            </div>
          </div>
          <ul className="divide-y divide-slate-100">
            {sent.map((d) => (
              <li key={d.id} className="flex items-center gap-2 px-5 py-2.5 text-sm text-slate-700">
                <FileText className="size-4 text-slate-400" /> {d.filename}
                <span className="text-xs text-slate-400">{d.pageCount > 1 ? `${d.pageCount} pages` : ""}</span>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-slate-50 px-5 py-4">
            <div>
              <p className="text-sm font-medium text-slate-900">Track all your requests in one place</p>
              <p className="text-xs text-slate-500">Free for releasing facilities. See every incoming request, reminders and history.</p>
            </div>
            <button type="button" className={buttonClass("secondary", "sm")}>
              Create a free account
            </button>
          </div>
        </Card>
      )}

      <div className="grid gap-5 md:grid-cols-[1fr_1fr]">
        <Card>
          <CardHeader title="Patient" />
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 px-5 py-4 text-sm">
            <Field label="Name" value={patientName(patient)} />
            <Field label="Date of birth" value={`${isoDay(patient.dob)} (${age(patient.dob, t)}y)`} />
            <Field label="Sex" value={patient.sex} />
            <Field label="Requesting MRN" value={patient.mrn} />
            <Field label="Ordering physician" value={doctor?.name ?? ""} />
            <Field label="Purpose" value="Continuity of care (inpatient)" />
          </dl>
        </Card>
        <Card>
          <CardHeader title="Records requested" subtitle="Please send only what's listed" />
          <ul className="divide-y divide-slate-100">
            {items.map((i) => (
              <li key={i.id} className="px-5 py-2.5">
                <p className="text-sm font-medium text-slate-800">{recordTypeLabel(i.recordType)}</p>
                <p className="text-xs text-slate-500">
                  {range(i.dateFrom, i.dateTo)}
                  {i.note && ` · ${i.note}`}
                </p>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      {umrf && (
        <Card className="mt-5">
          <CardHeader title="Signed authorization (UMRF)" subtitle="Patient-signed release attached by the requesting unit" />
          <div className="p-4">
            <DocPreview doc={umrf} token={token} height="h-[30rem]" />
          </div>
        </Card>
      )}

      {!done && (
        <Hsp2Upload
          token={token}
          defaultSender={contact.name}
          items={items.map((i) => ({ id: i.id, label: recordTypeLabel(i.recordType), range: range(i.dateFrom, i.dateTo) }))}
        />
      )}
    </>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs text-slate-500">{label}</dt>
      <dd className="font-medium text-slate-900">{value}</dd>
    </div>
  );
}
