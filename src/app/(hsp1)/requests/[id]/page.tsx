import Link from "next/link";
import { notFound } from "next/navigation";
import clsx from "clsx";
import { AlertTriangle, ArrowRight, CheckCircle2, ChevronLeft, ClipboardCheck, ExternalLink, FileText, Flag, Hourglass, Link2, Mail, Timer } from "lucide-react";
import { Elapsed } from "@/components/clock";
import { DocPreview } from "@/components/DocPreview";
import { AccessGate } from "@/components/AccessGate";
import { SendControls } from "@/components/requests/RequestActions";
import { AuditLog, StatusStepper } from "@/components/requests/Timeline";
import { Badge, ButtonLink, Card, CardHeader, StatusChip, VerifiedBadge } from "@/components/ui";
import { escalationFor } from "@/lib/status";
import { escalationSettings, now } from "@/lib/clock";
import { coverage } from "@/lib/coverage";
import { flagReasonMeta } from "@/lib/flagReasons";
import { ago, dateTime, duration, range } from "@/lib/format";
import { recordTypeLabel } from "@/lib/recordTypes";
import * as repo from "@/lib/repo";
import { currentUser } from "@/lib/session";
import { patientName } from "@/lib/workflow";

export default async function RequestPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const r = repo.requestById(id);
  if (!r) notFound();
  const user = await currentUser();
  const patient = repo.patientById(r.patientId)!;
  if (!repo.hasAccess(user.id, patient.id)) return <AccessGate patientId={patient.id} />;

  const t = now();
  const facility = repo.facilityById(r.facilityId)!;
  const contact = repo.contactById(r.contactId)!;
  const contacts = repo.contactsFor(facility.id);
  const items = repo.itemsFor(r.id);
  const events = repo.eventsFor(r.id).reverse();
  const emails = repo.emailsFor(r.id);
  const umrf = r.umrfDocumentId ? repo.documentById(r.umrfDocumentId) : undefined;
  const doctor = repo.userById(r.orderingDoctorId);
  const nurse = r.nurseId ? repo.userById(r.nurseId) : undefined;
  const parent = r.parentId ? repo.requestById(r.parentId) : undefined;
  const followUps = repo.followUpsOf(r.id);
  const escalation = escalationFor(r, t, escalationSettings());
  const cov = r.status === "filed" ? coverage(items, repo.segmentsFor(r.id)) : null;
  const flaggedBy = r.flaggedById ? repo.userById(r.flaggedById) : undefined;

  return (
    <>
      <Link href="/" className="mb-3 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800">
        <ChevronLeft className="size-4" /> Requests
      </Link>

      <div className="mb-5 flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="mb-1 flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs text-slate-500">{r.code}</span>
            <StatusChip status={r.status} />
            {r.attempts > 1 && <Badge>{r.attempts} send attempts</Badge>}
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            <Link href={`/patients/${patient.id}`} className="hover:underline">
              {patientName(patient)}
            </Link>
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Rm {patient.room} · {patient.mrn} · ordered by {doctor?.name}
            {nurse && <> · nurse {nurse.name}</>}
          </p>
        </div>
        <Link href={`/r/${r.token}`} target="_blank" className="inline-flex items-center gap-1.5 rounded-lg border border-dashed border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-600 hover:border-brand-400 hover:text-brand-700">
          <Link2 className="size-3.5" /> Open HSP2&apos;s secure link <ExternalLink className="size-3" />
        </Link>
      </div>

      <Card className="mb-5 p-5">
        <StatusStepper r={r} />
      </Card>

      {/* Status banner with the next step */}
      {r.status === "draft" && (
        <Banner tone="slate" icon={<FileText className="size-5" />} title="Ready to send" body={parent ? `Follow-up to ${parent.code}, pre-filled from the original request. Review and send in one tap.` : "This request hasn't been sent yet."}>
          <SendControls requestId={r.id} mode="draft" contacts={contacts} currentContactId={r.contactId} />
        </Banner>
      )}
      {r.status === "send_failed" && (
        <Banner tone="red" icon={<AlertTriangle className="size-5" />} title="Send failed" body={r.failureReason ?? "Delivery did not go through."}>
          <SendControls requestId={r.id} mode="resend" contacts={contacts} currentContactId={r.contactId} />
        </Banner>
      )}
      {(r.status === "sent" || r.status === "opened") &&
        (escalation ? (
          <Banner
            tone="orange"
            icon={<Timer className="size-5" />}
            title={escalation.kind === "not_opened" ? `Not opened after ${escalation.windowHours} hours` : `No records ${escalation.windowHours} hours after opening`}
            body={`Overdue by ${duration(escalation.overdueBy)}. Send a reminder to ${contact.name} (${contact.email}), or pick a different contact.`}
          >
            <SendControls requestId={r.id} mode="reminder" contacts={contacts} currentContactId={r.contactId} />
          </Banner>
        ) : (
          <Banner
            tone={r.status === "opened" ? "violet" : "sky"}
            icon={<Hourglass className="size-5" />}
            title={
              <>
                Waiting on {facility.shortName} · <Elapsed since={r.sentAt ?? r.createdAt} initialNow={t} />
              </>
            }
            body={r.status === "opened" ? `${contact.name} opened the link ${ago(r.openedAt!, t)} and is gathering records.` : `Delivered to ${contact.name}. Not opened yet. Serona will prompt you if it isn't opened within ${escalationSettings().openWindowHours} hours.`}
          >
            <SendControls requestId={r.id} mode="reminder" contacts={contacts} currentContactId={r.contactId} quiet />
          </Banner>
        ))}
      {r.status === "records_sent" && (
        <Banner tone="amber" icon={<ClipboardCheck className="size-5" />} title={`Records arrived ${ago(r.recordsSentAt!, t)}`} body={`Sent by ${r.hsp2SenderName ?? contact.name}${r.hsp2Note ? `: "${r.hsp2Note}"` : ""}. Confirm the suggested labels to file them.`}>
          <ButtonLink href={`/requests/${r.id}/review`} variant="warning">
            Review &amp; file <ArrowRight className="size-4" />
          </ButtonLink>
        </Banner>
      )}
      {r.status === "filed" && cov && (
        <Banner
          tone={cov.gaps.length ? "amber" : "emerald"}
          icon={<CheckCircle2 className="size-5" />}
          title={cov.gaps.length ? `Filed with ${cov.gaps.length} gap${cov.gaps.length > 1 ? "s" : ""}` : "Filed. Everything requested was received."}
          body={`${cov.received} of ${cov.total} requested items received${cov.gaps.length ? `. Missing: ${cov.gaps.map((g) => recordTypeLabel(g.item.recordType)).join(", ")}` : ""}.`}
        >
          <ButtonLink href={`/patients/${patient.id}#${r.code}`} variant="secondary">
            View on patient page <ArrowRight className="size-4" />
          </ButtonLink>
        </Banner>
      )}

      {r.flagType && (
        <div className="mb-5 flex gap-3 rounded-xl border border-rose-200 bg-rose-50/60 px-4 py-3 text-sm">
          <Flag className="mt-0.5 size-4 shrink-0 text-rose-600" />
          <div className="min-w-0 flex-1">
            <p className="font-medium text-rose-900">
              Flagged {flagReasonMeta(r.flagReason)?.label.toLowerCase() ?? (r.flagType === "incorrect" ? "incorrect" : "need more")} by {flaggedBy?.name} {r.flaggedAt && ago(r.flaggedAt, t)}
            </p>
            {r.flagNote && <p className="text-rose-800">&ldquo;{r.flagNote}&rdquo;</p>}
          </div>
          {followUps.map((f) => (
            <Link key={f.id} href={`/requests/${f.id}`} className="shrink-0 self-center text-sm font-medium text-rose-700 hover:underline">
              Follow-up {f.code} →
            </Link>
          ))}
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-[1fr_380px]">
        <div className="space-y-5">
          <Card>
            <CardHeader title="Records requested" subtitle={r.orderNote ? <>Order: &ldquo;{r.orderNote}&rdquo;</> : "From the doctor's order"} />
            <ul className="divide-y divide-slate-100">
              {items.map((i) => {
                const c = cov?.perItem.find((x) => x.item.id === i.id);
                return (
                  <li key={i.id} className="flex items-center gap-3 px-5 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-slate-800">{recordTypeLabel(i.recordType)}</p>
                      <p className="text-xs text-slate-500">
                        {range(i.dateFrom, i.dateTo)}
                        {i.note && <> · {i.note}</>}
                      </p>
                    </div>
                    {c && (c.status === "received" ? <Badge tone="emerald">Received</Badge> : c.status === "out_of_range" ? <Badge tone="amber">Outside time frame</Badge> : <Badge tone="red">Missing</Badge>)}
                  </li>
                );
              })}
            </ul>
          </Card>

          <Card>
            <CardHeader
              title="Sent to"
              action={<VerifiedBadge label="Verified destination" />}
            />
            <div className="px-5 py-4 text-sm">
              <p className="font-medium text-slate-900">{facility.name}</p>
              <p className="text-slate-500">{facility.address}</p>
              <p className="mt-2 text-slate-700">
                {contact.name} · {contact.title}
              </p>
              <p className="text-slate-500">
                {contact.email} · {contact.phone}
              </p>
            </div>
          </Card>

          {umrf && (
            <Card>
              <CardHeader title="Signed release form (UMRF)" subtitle={`Attached ${dateTime(umrf.uploadedAt)}${umrf.source === "camera" ? " · phone photo" : ""}`} />
              <div className="p-4">
                <DocPreview doc={umrf} height="h-[28rem]" />
              </div>
            </Card>
          )}

          {(parent || followUps.length > 0) && (
            <Card className="px-5 py-4 text-sm">
              {parent && (
                <p>
                  Follow-up to{" "}
                  <Link href={`/requests/${parent.id}`} className="font-medium text-brand-700 hover:underline">
                    {parent.code}
                  </Link>
                </p>
              )}
              {followUps.map((f) => (
                <p key={f.id}>
                  Follow-up request{" "}
                  <Link href={`/requests/${f.id}`} className="font-medium text-brand-700 hover:underline">
                    {f.code}
                  </Link>{" "}
                  <StatusChip status={f.status} className="ml-1" />
                </p>
              ))}
            </Card>
          )}
        </div>

        <div className="space-y-5">
          <Card>
            <CardHeader title="Activity" subtitle="Every attempt is logged" />
            <div className="px-5 py-4">
              <AuditLog events={events} />
            </div>
          </Card>
          <Card>
            <CardHeader
              title="Emails sent"
              subtitle="Simulated, nothing leaves this demo"
              action={
                <Link href={`/inbox?request=${r.id}`} className="text-xs font-medium text-brand-700 hover:underline">
                  Open inbox
                </Link>
              }
            />
            <ul className="divide-y divide-slate-100">
              {emails.length === 0 && <li className="px-5 py-4 text-sm text-slate-500">None yet.</li>}
              {emails.map((e) => (
                <li key={e.id}>
                  <Link href={`/inbox?request=${r.id}&email=${e.id}`} className="flex gap-3 px-5 py-3 hover:bg-slate-50">
                    <Mail className="mt-0.5 size-4 shrink-0 text-slate-400" />
                    <span className="min-w-0">
                      <span className="block truncate text-sm text-slate-800">{e.subject}</span>
                      <span className="block truncate text-xs text-slate-500">
                        To {e.toName} · {e.side === "hsp2" ? facility.shortName : "Mercy Ridge"} · {ago(e.at, t)}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>
    </>
  );
}

const BANNER_TONES = {
  slate: "border-slate-200 bg-white text-slate-700",
  red: "border-rose-200 bg-rose-50 text-rose-800",
  orange: "border-orange-200 bg-orange-50 text-orange-900",
  sky: "border-sky-200 bg-sky-50/70 text-sky-900",
  violet: "border-violet-200 bg-violet-50/70 text-violet-900",
  amber: "border-amber-200 bg-amber-50 text-amber-900",
  emerald: "border-emerald-200 bg-emerald-50 text-emerald-900",
};

function Banner({ tone, icon, title, body, children }: { tone: keyof typeof BANNER_TONES; icon: React.ReactNode; title: React.ReactNode; body: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className={clsx("mb-5 flex flex-col gap-4 rounded-xl border px-5 py-4 sm:flex-row sm:items-start", BANNER_TONES[tone])}>
      <span className="mt-0.5 shrink-0">{icon}</span>
      <div className="min-w-0 flex-1">
        <p className="font-semibold">{title}</p>
        <p className="mt-0.5 text-sm opacity-80">{body}</p>
      </div>
      {children}
    </div>
  );
}
