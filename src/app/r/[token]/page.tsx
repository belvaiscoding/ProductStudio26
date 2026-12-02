import { CheckCircle2, FileText, LinkIcon } from "lucide-react";
import { DocPreview } from "@/components/DocPreview";
import { Hsp2Upload, MarkOpened } from "@/components/hsp2/Hsp2Upload";
import { Card, CardHeader, Field, FrostPanel, RouteLine, Stamp, VerifiedBadge } from "@/components/ui";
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
      <FrostPanel className="mx-auto max-w-md px-8 py-10 text-center">
        <LinkIcon className="mx-auto size-8 text-ink-muted" />
        <h1 className="mt-3 font-display text-2xl text-violet">This link isn&apos;t valid</h1>
        <p className="mt-2 font-statement text-sm text-ink">It may have been replaced by a newer request. Check your email for the latest link.</p>
      </FrostPanel>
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

      <FrostPanel className="mb-8 overflow-hidden">
        <div className="px-6 py-8 sm:px-8 sm:py-10">
          <p className="text-label">Serona · Secure records request</p>
          <h1 className="mt-3 max-w-2xl font-display text-[28px] leading-tight text-violet sm:text-[44px]">
            {home.shortName} needs records for one patient.
          </h1>
          <p className="mt-3 max-w-xl font-statement text-base text-ink sm:text-lg">
            For {contact.name} at {facility.name}. No account needed — upload and mark sent.
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ink-muted">
            <VerifiedBadge label="Verified requester" />
            <span>
              {requester?.name}, {requester?.title}
            </span>
            <span className="font-mono tabular">{r.code}</span>
            <span>sent {dateTime(r.lastSentAt ?? r.createdAt)}</span>
          </div>
          <div className="mt-6 max-w-md">
            <RouteLine status={r.status} size="lg" requestId={r.id} />
          </div>
        </div>
      </FrostPanel>

      {done && (
        <Card className="mb-6 overflow-hidden">
          <div className="flex items-start gap-3 bg-filed-wash px-5 py-4">
            <CheckCircle2 className="mt-0.5 size-6 shrink-0 text-filed" />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-3">
                <p className="font-semibold text-filed">
                  Records sent. Thank you{r.hsp2SenderName ? `, ${r.hsp2SenderName.split(" ")[0]}` : ""}.
                </p>
                <Stamp kind="filed" />
              </div>
              <p className="mt-1 text-sm text-filed">
                {sent.length} file{sent.length === 1 ? "" : "s"} delivered to {home.shortName}
                {r.recordsSentAt && ` ${dateTime(r.recordsSentAt)}`}. No fax confirmation sheet needed.
              </p>
            </div>
          </div>
          <ul className="divide-y divide-frost-line">
            {sent.map((d) => (
              <li key={d.id} className="flex items-center gap-2 px-5 py-2.5 text-sm text-ink">
                <FileText className="size-4 text-ink-muted" /> {d.filename}
                <span className="font-mono text-xs text-ink-muted tabular">{d.pageCount > 1 ? `${d.pageCount} pages` : ""}</span>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-frost-line bg-muted-wash px-5 py-4">
            <div>
              <p className="text-sm font-medium text-ink">Track all your requests in one place</p>
              <p className="text-xs text-ink-muted">Free for releasing facilities. See every incoming request, reminders and history.</p>
            </div>
            <button
              type="button"
              className="pressable inline-flex h-8 items-center justify-center gap-2 rounded-control border border-frost-line bg-surface px-3 text-sm font-medium text-ink hover:bg-muted-wash"
            >
              Create a free account
            </button>
          </div>
        </Card>
      )}

      <div className="grid gap-5 md:grid-cols-[1fr_1fr]">
        <Card>
          <CardHeader title="Patient" />
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 px-5 py-4">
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
          <ul className="divide-y divide-frost-line">
            {items.map((i) => (
              <li key={i.id} className="px-5 py-2.5">
                <p className="text-sm font-medium text-ink">{recordTypeLabel(i.recordType)}</p>
                <p className="font-mono text-xs text-ink-muted tabular">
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
