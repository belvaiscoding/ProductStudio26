import Link from "next/link";
import { notFound } from "next/navigation";
import clsx from "clsx";
import { AlertTriangle, ArrowRight, CheckCircle2, ChevronLeft, ClipboardCheck, ExternalLink, FileText, Flag, Hourglass, Link2, Mail, Timer } from "lucide-react";
import { Elapsed } from "@/components/clock";
import { DocPreview } from "@/components/DocPreview";
import { AccessGate } from "@/components/AccessGate";
import { SendControls } from "@/components/requests/RequestActions";
import { AuditLog, StatusStepper } from "@/components/requests/Timeline";
import { Badge, ButtonLink, Card, CardHeader, RouteLine, Stamp, StatusChip, VerifiedBadge } from "@/components/ui";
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
  const cov = r.status === "filed"? coverage(items, repo.segmentsFor(r.id)) : null;
  const flaggedBy = r.flaggedById ? repo.userById(r.flaggedById) : undefined;

  return (
    <>
      <Link href="/requests" className="mb-3 inline-flex items-center gap-1 text-sm text-ink-muted hover:text-ink">
        <ChevronLeft className="size-4" /> Requests
      </Link>

      <div className="mb-5 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-label mb-2">Serona · Request {r.code}</p>
          <div className="mb-1 flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs text-ink-muted tabular">{r.code}</span>
            <StatusChip status={r.status} />
            {r.status === "filed" && <Stamp kind="filed" />}
            {r.status === "send_failed" && <Stamp kind="send_failed" />}
            {r.attempts > 1 && <Badge>{r.attempts} send attempts</Badge>}
          </div>
          <h1 className="font-display text-[28px] leading-tight tracking-tight text-violet sm:text-[44px]" style={{ viewTransitionName: `request-title-${r.id}` }}>
            <Link href={`/patients/${patient.id}`} className="hover:underline">
              {patientName(patient)}
            </Link>
          </h1>
          <p className="mt-2 font-statement text-base text-ink">
            Rm {patient.room} · <span className="font-mono tabular">{patient.mrn}</span> · ordered by {doctor?.name}
            {nurse && <> · nurse {nurse.name}</>}
          </p>
        </div>
        <Link href={`/r/${r.token}`} target="_blank" className="inline-flex items-center gap-1.5 rounded-control border border-dashed border-frost-line px-3 py-1.5 text-xs font-medium text-ink-muted hover:border-violet hover:text-violet">
          <Link2 className="size-3.5" /> Open HSP2&apos;s secure link <ExternalLink className="size-3" />
        </Link>
      </div>

      <Card className="mb-5 p-5">
        <RouteLine status={r.status} size="lg" requestId={r.id} />
        <div className="mt-4 border-t border-frost-line pt-4">
          <StatusStepper r={r} />
        </div>
      </Card>

      {/* Status banner with the next step */}
      {r.status === "draft"&& (
        <Banner tone="muted" icon={<FileText className="size-5"/>} title="Ready to send" body={parent ? `Follow-up to ${parent.code}, pre-filled from the original request. Review and send in one tap.` : "This request hasn't been sent yet."}>
          <SendControls requestId={r.id} mode="draft" contacts={contacts} currentContactId={r.contactId} />
        </Banner>
      )}
      {r.status === "send_failed"&& (
        <Banner tone="rose" icon={<AlertTriangle className="size-5"/>} title="Send failed" body={r.failureReason ?? "Delivery did not go through."}>
          <SendControls requestId={r.id} mode="resend" contacts={contacts} currentContactId={r.contactId} />
        </Banner>
      )}
      {(r.status === "sent"|| r.status === "opened") &&
        (escalation ? (
          <Banner
            tone="waiting" icon={<Timer className="size-5"/>}
            title={escalation.kind === "not_opened"? `Not opened after ${escalation.windowHours} hours` : `No records ${escalation.windowHours} hours after opening`}
            body={`Overdue by ${duration(escalation.overdueBy)}. Send a reminder to ${contact.name} (${contact.email}), or pick a different contact.`}
          >
            <SendControls requestId={r.id} mode="reminder" contacts={contacts} currentContactId={r.contactId} />
          </Banner>
        ) : (
          <Banner
            tone={r.status === "opened"? "violet": "periwinkle" }
            icon={<Hourglass className="size-5"/>}
            title={
              <>
                Waiting on {facility.shortName} · <Elapsed since={r.sentAt ?? r.createdAt} initialNow={t} />
              </>
            }
            body={r.status === "opened"? `${contact.name} opened the link ${ago(r.openedAt!, t)} and is gathering records.` : `Delivered to ${contact.name}. Not opened yet. Serona will prompt you if it isn't opened within ${escalationSettings().openWindowHours} hours.`}
          >
            <SendControls requestId={r.id} mode="reminder" contacts={contacts} currentContactId={r.contactId} quiet />
          </Banner>
        ))}
      {r.status === "records_sent"&& (
        <Banner tone="waiting" icon={<ClipboardCheck className="size-5"/>} title={`Records arrived ${ago(r.recordsSentAt!, t)}`} body={`Sent by ${r.hsp2SenderName ?? contact.name}${r.hsp2Note ? `: "${r.hsp2Note}"` : ""}. Confirm the suggested labels to file them.`}>
          <ButtonLink href={`/requests/${r.id}/review`} variant="warning">
            Review &amp; file <ArrowRight className="size-4"/>
          </ButtonLink>
        </Banner>
      )}
      {r.status === "filed"&& cov && (
        <Banner
          tone={cov.gaps.length ? "waiting": "filed" }
          icon={<CheckCircle2 className="size-5"/>}
          title={cov.gaps.length ? `Filed with ${cov.gaps.length} gap${cov.gaps.length > 1 ? "s" : ""}` : "Filed. Everything requested was received."}
          body={`${cov.received} of ${cov.total} requested items received${cov.gaps.length ? `. Missing: ${cov.gaps.map((g) => recordTypeLabel(g.item.recordType)).join(", ")}` : ""}.`}
        >
          <ButtonLink href={`/patients/${patient.id}#${r.code}`} variant="secondary">
            View on patient page <ArrowRight className="size-4"/>
          </ButtonLink>
        </Banner>
      )}

      {r.flagType && (
        <div className="mb-5 flex gap-3 rounded-panel border border-rose/30 bg-rose-wash px-4 py-3 text-sm">
          <Flag className="mt-0.5 size-4 shrink-0 text-rose"/>
          <div className="min-w-0 flex-1">
            <p className="font-medium text-rose">
              Flagged {flagReasonMeta(r.flagReason)?.label.toLowerCase() ?? (r.flagType === "incorrect"? "incorrect": "need more")} by {flaggedBy?.name} {r.flaggedAt && ago(r.flaggedAt, t)}
            </p>
            {r.flagNote && <p className="text-rose">&ldquo;{r.flagNote}&rdquo;</p>}
          </div>
          {followUps.map((f) => (
            <Link key={f.id} href={`/requests/${f.id}`} className="shrink-0 self-center text-sm font-medium text-rose hover:underline">
              Follow-up {f.code} →
            </Link>
          ))}
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-[1fr_380px]">
        <div className="space-y-5">
          <Card>
            <CardHeader title="Records requested" subtitle={r.orderNote ? <>Order: &ldquo;{r.orderNote}&rdquo;</> : "From the doctor's order"} />
            <ul className="divide-y divide-frost-line">
              {items.map((i) => {
                const c = cov?.perItem.find((x) => x.item.id === i.id);
                return (
                  <li key={i.id} className="flex items-center gap-3 px-5 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-ink">{recordTypeLabel(i.recordType)}</p>
                      <p className="text-xs text-ink-muted">
                        {range(i.dateFrom, i.dateTo)}
                        {i.note && <> · {i.note}</>}
                      </p>
                    </div>
                    {c && (c.status === "received"? <Badge tone="filed">Received</Badge> : c.status === "out_of_range"? <Badge tone="waiting">Outside time frame</Badge> : <Badge tone="rose">Missing</Badge>)}
                  </li>
                );
              })}
            </ul>
          </Card>

          <Card>
            <CardHeader
              title="Sent to" action={<VerifiedBadge label="Verified destination"/>}
            />
            <div className="px-5 py-4 text-sm">
              <p className="font-medium text-ink">{facility.name}</p>
              <p className="text-ink-muted">{facility.address}</p>
              <p className="mt-2 text-ink">
                {contact.name} · {contact.title}
              </p>
              <p className="text-ink-muted">
                {contact.email} · {contact.phone}
              </p>
            </div>
          </Card>

          {umrf && (
            <Card>
              <CardHeader title="Signed release form (UMRF)" subtitle={`Attached ${dateTime(umrf.uploadedAt)}${umrf.source === "camera"? "· phone photo": "" }`} />
              <div className="p-4">
                <DocPreview doc={umrf} height="h-[28rem]"/>
              </div>
            </Card>
          )}

          {(parent || followUps.length > 0) && (
            <Card className="px-5 py-4 text-sm">
              {parent && (
                <p>
                  Follow-up to{" "}
                  <Link href={`/requests/${parent.id}`} className="font-medium text-violet hover:underline">
                    {parent.code}
                  </Link>
                </p>
              )}
              {followUps.map((f) => (
                <p key={f.id}>
                  Follow-up request{" "}
                  <Link href={`/requests/${f.id}`} className="font-medium text-violet hover:underline">
                    {f.code}
                  </Link>{" "}
                  <StatusChip status={f.status} className="ml-1"/>
                </p>
              ))}
            </Card>
          )}
        </div>

        <div className="space-y-5">
          <Card>
            <CardHeader title="Activity" subtitle="Every attempt is logged"/>
            <div className="px-5 py-4">
              <AuditLog events={events} />
            </div>
          </Card>
          <Card>
            <CardHeader
              title="Emails sent" subtitle="Simulated, nothing leaves this demo" action={
                <Link href={`/inbox?request=${r.id}`} className="text-xs font-medium text-violet hover:underline">
                  Open inbox
                </Link>
              }
            />
            <ul className="divide-y divide-frost-line">
              {emails.length === 0 && <li className="px-5 py-4 text-sm text-ink-muted">None yet.</li>}
              {emails.map((e) => (
                <li key={e.id}>
                  <Link href={`/inbox?request=${r.id}&email=${e.id}`} className="flex gap-3 px-5 py-3 hover:bg-muted-wash">
                    <Mail className="mt-0.5 size-4 shrink-0 text-ink-muted"/>
                    <span className="min-w-0">
                      <span className="block truncate text-sm text-ink">{e.subject}</span>
                      <span className="block truncate text-xs text-ink-muted">
                        To {e.toName} · {e.side === "hsp2"? facility.shortName : "Mercy Ridge"} · {ago(e.at, t)}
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
  muted: "border-frost-line bg-surface text-ink",
  rose: "border-rose/30 bg-rose-wash text-rose",
  waiting: "border-waiting/30 bg-waiting-wash text-waiting",
  periwinkle: "border-periwinkle/30 bg-periwinkle-wash text-periwinkle",
  violet: "border-violet/30 bg-violet-wash text-violet",
  filed: "border-filed/30 bg-filed-wash text-filed",
};

function Banner({ tone, icon, title, body, children }: { tone: keyof typeof BANNER_TONES; icon: React.ReactNode; title: React.ReactNode; body: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className={clsx("mb-5 flex flex-col gap-4 rounded-panel border px-5 py-4 sm:flex-row sm:items-start", BANNER_TONES[tone])}>
      <span className="mt-0.5 shrink-0">{icon}</span>
      <div className="min-w-0 flex-1">
        <p className="font-semibold">{title}</p>
        <p className="mt-0.5 text-sm opacity-80">{body}</p>
      </div>
      {children}
    </div>
  );
}
