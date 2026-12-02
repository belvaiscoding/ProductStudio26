import Link from "next/link";
import { notFound } from "next/navigation";
import clsx from "clsx";
import { AlertCircle, ArrowRight, CheckCircle2, ChevronLeft, CircleDashed, FileText, Pencil, Plus, ShieldAlert } from "lucide-react";
import { AccessGate } from "@/components/AccessGate";
import { Aurora } from "@/components/Aurora";
import { AccessRequests, type PendingItem } from "@/components/patients/AccessRequests";
import { FlagDialog } from "@/components/patients/FlagDialog";
import { SharePanel } from "@/components/patients/SharePanel";
import { ViewDoc } from "@/components/patients/ViewDoc";
import { AutoRequestButton } from "@/components/patients/AutoRequestButton";
import { AuditLog } from "@/components/requests/Timeline";
import { Badge, ButtonLink, Card, CardHeader, FrostPanel, Stamp, StatusChip } from "@/components/ui";
import { now } from "@/lib/clock";
import { coverage } from "@/lib/coverage";
import { flagReasonMeta, isQuarantined } from "@/lib/flagReasons";
import { age, ago, isoDay, range } from "@/lib/format";
import { recordTypeLabel } from "@/lib/recordTypes";
import * as repo from "@/lib/repo";
import { currentUser } from "@/lib/session";
import { STATUS_META } from "@/lib/status";
import type { Segment, StoredDocument } from "@/lib/types";
import { patientName } from "@/lib/workflow";

export default async function PatientPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ filed?: string }> }) {
  const { id } = await params;
  const { filed } = await searchParams;
  const patient = repo.patientById(id);
  if (!patient) notFound();
  const user = await currentUser();
  const team = repo.careTeam(patient.id);
  if (!repo.hasAccess(user.id, patient.id)) return <AccessGate patientId={patient.id} />;

  const t = now();

  const today = new Date(t).toISOString().slice(0, 10);
  const attending = repo.userById(patient.attendingId);
  const requests = repo.requestsForPatient(patient.id);
  const codes = new Map(requests.map((r) => [r.id, r.code]));
  const users = repo.users();
  const usersById = new Map(users.map((u) => [u.id, u]));
  const grantedBy = Object.fromEntries(
    repo.grantsFor(patient.id).map((g) => [g.userId, g.grantedById ? `Added by ${usersById.get(g.grantedById)?.name ?? "teammate"}${g.note ? ` · ${g.note}` : ""}` : (usersById.get(g.userId)?.title ?? "")]),
  );
  const teamIds = new Set(team.map((u) => u.id));
  const isClinician = user.role !== "uc";
  const pendingAccess: PendingItem[] = repo.pendingAccessRequests(patient.id).flatMap((ar) => {
    const who = usersById.get(ar.requesterId);
    return who ? [{ id: ar.id, patientId: patient.id, name: who.name, initials: who.initials, role: who.role, title: who.title, reason: ar.reason, note: ar.note, when: ago(ar.createdAt, t) }] : [];
  });

  return (
    <>
      <Link href="/patients" className="mb-3 inline-flex items-center gap-1 text-sm text-ink-muted hover:text-ink">
        <ChevronLeft className="size-4"/> Patients
      </Link>

      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink">{patientName(patient)}</h1>
          <p className="mt-1 text-sm text-ink-muted">
            {age(patient.dob, t)}y {patient.sex} · Rm {patient.room} · {patient.mrn} · Attending {attending?.name}
          </p>
          <p className="mt-0.5 text-sm text-ink-muted">
            {patient.reason}
            {patient.historyNote && <> · {patient.historyNote}</>}
          </p>
        </div>
        <ButtonLink href={`/requests/new?patient=${patient.id}`} variant="secondary">
          <Plus className="size-4"/> Request records
        </ButtonLink>
      </div>

      {filed && <FiledMoment code={filed} />}

      <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
        <div className="space-y-5">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-ink-muted">Outside records</h2>
          {requests.length === 0 && (
            <Card className="px-5 py-10 text-center text-sm text-ink-muted">
              No outside records requested yet.{" "}
              <Link href={`/requests/new?patient=${patient.id}`} className="font-medium text-violet hover:underline">
                Start a request
              </Link>
            </Card>
          )}
          {requests.map((r) => {
            const facility = repo.facilityById(r.facilityId)!;
            const items = repo.itemsFor(r.id);
            const segs = repo.segmentsFor(r.id);
            const docs = new Map(repo.receivedDocuments(r.id).map((d) => [d.id, d]));
            const followUps = repo.followUpsOf(r.id);
            const parent = r.parentId ? codes.get(r.parentId) : undefined;

            if (r.status !== "filed") {
              return (
                <Card key={r.id} id={r.code} className="scroll-mt-20">
                  <Link href={r.status === "records_sent"? `/requests/${r.id}/review` : `/requests/${r.id}`} className="flex flex-wrap items-center gap-3 px-5 py-4 hover:bg-muted-wash">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-ink">
                        {facility.name} <span className="ml-1 font-mono text-xs font-normal text-ink-muted">{r.code}</span>
                      </p>
                      <p className="text-xs text-ink-muted">
                        {items.map((i) => recordTypeLabel(i.recordType)).join(", ")}
                        {parent && ` · follow-up to ${parent}`}
                      </p>
                    </div>
                    <StatusChip status={r.status} />
                    <span className="text-xs text-ink-muted">{STATUS_META[r.status].hint}</span>
                    <ArrowRight className="size-4 text-ink-muted"/>
                  </Link>
                </Card>
              );
            }

            if (isQuarantined(r)) {
              const followUp = followUps[0];
              return (
                <Card key={r.id} id={r.code} className="scroll-mt-20 overflow-hidden border-rose/30">
                  <div className="flex items-start gap-3 bg-rose-wash px-5 py-4">
                    <ShieldAlert className="mt-0.5 size-5 shrink-0 text-rose" aria-hidden />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-ink">
                        {facility.name} <span className="ml-1 font-mono text-xs font-normal text-ink-muted">{r.code}</span>
                      </p>
                      <p className="mt-0.5 text-sm text-rose">
                        Quarantined: {usersById.get(r.flaggedById ?? "")?.name ?? "A clinician"} flagged these pages as another patient&apos;s. They&apos;re hidden from the chart and can&apos;t be opened.
                      </p>
                      {followUp ? (
                        <Link href={`/requests/${followUp.id}`} className="mt-1.5 inline-flex items-center gap-1 text-sm font-medium text-violet hover:underline">
                          Corrected records: {followUp.code} ({STATUS_META[followUp.status].label.toLowerCase()}) <ArrowRight className="size-3.5"/>
                        </Link>
                      ) : null}
                    </div>
                  </div>
                </Card>
              );
            }

            const cov = coverage(items, segs);
            return (
              <Card key={r.id} id={r.code} className="scroll-mt-20 overflow-hidden">
                <CardHeader
                  title={
                    <span className="flex flex-wrap items-center gap-2">
                      {facility.name}
                      <span className="font-mono text-xs font-normal text-ink-muted">{r.code}</span>
                    </span>
                  }
                  subtitle={
                    <>
                      Filed {ago(r.filedAt!, t)} · {cov.received} of {cov.total} requested items
                      {parent && <> · follow-up to {parent}</>}
                    </>
                  }
                  action={
                    <div className="flex items-center gap-2">
                      {cov.gaps.length === 0 ? <Badge tone="filed">Complete</Badge> : <Badge tone="waiting">{cov.gaps.length} gap{cov.gaps.length > 1 ? "s" : ""}</Badge>}
                      {isClinician && !r.flagType && <FlagDialog requestId={r.id} code={r.code} items={items} gapIds={cov.gaps.map((g) => g.item.id)} today={today} />}
                    </div>
                  }
                />
                <ul className="divide-y divide-frost-line">
                  {cov.perItem.map(({ item, status, matches }) => (
                    <li key={item.id} className={clsx("px-5 py-3", status === "missing"&& "bg-rose-wash", status === "out_of_range"&& "bg-waiting-wash")}>
                      <div className="flex items-start gap-3">
                        {status === "received"? (
                          <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-filed"/>
                        ) : status === "out_of_range"? (
                          <AlertCircle className="mt-0.5 size-5 shrink-0 text-waiting"/>
                        ) : (
                          <CircleDashed className="mt-0.5 size-5 shrink-0 text-rose"/>
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="flex flex-wrap items-baseline gap-x-2 text-sm">
                            <span className="font-medium text-ink">{recordTypeLabel(item.recordType)}</span>
                            <span className="text-xs text-ink-muted">
                              requested {range(item.dateFrom, item.dateTo)}
                              {item.note && ` · ${item.note}`}
                            </span>
                          </p>
                          {status === "missing"&& <p className="mt-0.5 text-sm font-medium text-rose">Not received</p>}
                          {status === "out_of_range"&& <p className="mt-0.5 text-sm text-waiting">Received, but dated outside the requested time frame</p>}
                          {matches.length > 0 && (
                            <div className="mt-1.5 flex flex-wrap gap-1.5">
                              {matches.map((s) => (
                                <DocChip key={s.id} seg={s} doc={docs.get(s.documentId)!} />
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    </li>
                  ))}
                  {cov.extras.length > 0 && (
                    <li className="bg-waiting-wash px-5 py-3">
                      <p className="mb-1.5 text-xs font-medium uppercase tracking-wide text-ink-muted">Received, but not requested</p>
                      <div className="flex flex-wrap gap-1.5">
                        {cov.extras.map((s) => (
                          <DocChip key={s.id} seg={s} doc={docs.get(s.documentId)!} label />
                        ))}
                      </div>
                      {!r.flagType && (
                        <div className="mt-3 flex flex-wrap items-center gap-3">
                          <AutoRequestButton requestId={r.id} />
                          <p className="min-w-0 flex-1 text-xs text-ink-muted">
                            {`Asks ${facility.shortName} again for ${cov.gaps.length > 0 ? (cov.gaps.length === 1 ? "the report that's still missing" : `the ${cov.gaps.length} reports that are still missing`) : "the records on the original request"}, using the same signed form.`}
                          </p>
                        </div>
                      )}
                    </li>
                  )}
                </ul>
                {(r.flagType || followUps.length > 0) && (
                  <div className="border-t border-rose/20 bg-rose-wash px-5 py-2.5 text-sm text-rose">
                    Flagged {flagReasonMeta(r.flagReason)?.label.toLowerCase() ?? (r.flagType === "incorrect"? "incorrect": "need more")} by {usersById.get(r.flaggedById ?? "")?.name}
                    {r.flagNote && <>: &ldquo;{r.flagNote}&rdquo;</>}
                    {followUps.map((f) => (
                      <Link key={f.id} href={`/requests/${f.id}`} className="ml-2 font-medium underline">
                        {f.code} ({STATUS_META[f.status].label.toLowerCase()})
                      </Link>
                    ))}
                  </div>
                )}
              </Card>
            );
          })}
        </div>

        <div className="space-y-5">
          <Card id="care-team" className="scroll-mt-20 overflow-hidden">
            <CardHeader title="Care team" subtitle="Everyone here can see this page"/>
            {pendingAccess.length > 0 && (
              <div className="border-b border-waiting/30 bg-waiting-wash">
                <p className="px-5 pt-3 text-xs font-semibold uppercase tracking-wide text-ink-muted">
                  {pendingAccess.length} waiting for a decision
                </p>
                <AccessRequests items={pendingAccess} />
              </div>
            )}
            <SharePanel patientId={patient.id} team={team} others={users.filter((u) => !teamIds.has(u.id))} grantedBy={grantedBy} />
          </Card>
          <Card>
            <CardHeader title="Activity"/>
            <div className="max-h-[36rem] overflow-y-auto px-5 py-4">
              <AuditLog events={repo.patientEvents(patient.id).slice(0, 30)} showRequestCode={codes} />
            </div>
          </Card>
        </div>
      </div>
    </>
  );
}

function FiledMoment({ code }: { code: string }) {
  return (
    <div className="relative mb-5 overflow-hidden rounded-panel">
      <Aurora reveal className="absolute inset-0 opacity-70" />
      <FrostPanel className="relative flex flex-wrap items-center gap-3 px-4 py-3 text-sm text-filed">
        <CheckCircle2 className="size-4 shrink-0" />
        <span className="font-medium text-ink">
          <span className="font-mono tabular">{code}</span> filed. The care team has been notified.
        </span>
        <Stamp kind="filed" />
      </FrostPanel>
    </div>
  );
}

function DocChip({ seg, doc, label }: { seg: Segment; doc: StoredDocument; label?: boolean }) {
  const corrected = seg.recordType !== seg.suggestedType;
  return (
    <ViewDoc doc={doc} page={seg.pageStart} className="inline-flex max-w-full items-center gap-1.5 rounded-control border border-frost-line bg-surface px-2 py-1 text-xs text-ink hover:border-violet/40 hover:bg-violet-wash">
      <FileText className="size-3.5 shrink-0 text-ink-muted"/>
      <span className="truncate">
        {label && <span className="font-medium">{recordTypeLabel(seg.recordType)} · </span>}
        {isoDay(seg.documentDate)}
        {doc.pageCount > 1 && ` · p${seg.pageStart}${seg.pageEnd > seg.pageStart ? `–${seg.pageEnd}` : ""}`}
      </span>
      {corrected && <Pencil className="size-3 shrink-0 text-periwinkle" aria-label="Label corrected in review" />}
    </ViewDoc>
  );
}
