import Link from "next/link";
import clsx from "clsx";
import { AlertTriangle, CheckCircle2, ChevronRight, Clock, FileStack, Hourglass, Inbox, Lock, Search, Timer, UserPlus } from "lucide-react";
import { Elapsed } from "@/components/clock";
import { AccessRequests, type PendingItem } from "@/components/patients/AccessRequests";
import { QuickAction } from "@/components/requests/QuickAction";
import { Badge, Card, CardHeader, EmptyState, PageHeader, StatusChip, VerifiedBadge, inputClass } from "@/components/ui";
import { escalationSettings, now } from "@/lib/clock";
import { coverage } from "@/lib/coverage";
import { ago, duration } from "@/lib/format";
import { recordTypeLabel } from "@/lib/recordTypes";
import * as repo from "@/lib/repo";
import { currentUser } from "@/lib/session";
import { ACTIVE_STATUSES, escalationFor, isWaitingOnHsp2 } from "@/lib/status";
import { patientName } from "@/lib/workflow";

export default async function Dashboard() {
  const user = await currentUser();
  const t = now();
  const windows = escalationSettings();
  const mine = repo.accessiblePatientIds(user.id);
  const everything = repo.allRequests();
  const visible = everything.filter((r) => mine.has(r.patientId));
  const hidden = everything.length - visible.length;

  const rows = visible.map((r) => {
    const patient = repo.patientById(r.patientId)!;
    const facility = repo.facilityById(r.facilityId)!;
    const contact = repo.contactById(r.contactId)!;
    const items = repo.itemsFor(r.id);
    const escalation = escalationFor(r, t, windows);
    const since = r.sentAt ?? r.createdAt;
    return { r, patient, facility, contact, items, escalation, since };
  });

  const active = rows.filter((x) => ACTIVE_STATUSES.includes(x.r.status)).sort((a, b) => a.since - b.since);
  const done = rows.filter((x) => x.r.status === "filed").sort((a, b) => (b.r.filedAt ?? 0) - (a.r.filedAt ?? 0));

  const waiting = active.filter((x) => isWaitingOnHsp2(x.r.status) && x.r.status !== "send_failed");
  const attention = active.filter((x) => x.r.status === "send_failed" || x.r.status === "draft" || x.escalation);
  const toReview = active.filter((x) => x.r.status === "records_sent");
  const longest = waiting.length ? Math.max(...waiting.map((x) => t - x.since)) : 0;

  const accessItems: PendingItem[] = repo.pendingAccessRequestsFor(user.id).flatMap((ar) => {
    const who = repo.userById(ar.requesterId);
    const patient = repo.patientById(ar.patientId);
    if (!who || !patient) return [];
    return [{ id: ar.id, patientId: patient.id, patientLabel: patientName(patient), name: who.name, initials: who.initials, role: who.role, title: who.title, reason: ar.reason, note: ar.note, when: ago(ar.createdAt, t) }];
  });

  return (
    <>
      <PageHeader
        eyebrow={`${user.unit} · Outside records`}
        title={`Good ${greeting(t)}, ${greetingName(user.name)}`}
        subtitle="Every outside-records request for your patients, sorted by how long it's been waiting."
      />

      <form action="/patients" role="search" className="relative mb-6">
        <Search className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-slate-400" aria-hidden />
        <input
          type="search"
          name="q"
          autoComplete="off"
          placeholder="Find a patient: name, birth date, or MRN"
          aria-label="Find a patient by name, birth date or MRN"
          className={`${inputClass} h-12 pl-12 text-base`}
        />
      </form>

      {accessItems.length > 0 && (
        <Card className="animate-fade-up mb-6 overflow-hidden border-sun-300/70">
          <div className="flex items-center gap-2 border-b border-sun-300/50 bg-sun-100/70 px-5 py-3">
            <UserPlus className="size-4 text-sun-500" aria-hidden />
            <h2 className="text-[15px] font-semibold text-slate-900">
              {accessItems.length} {accessItems.length === 1 ? "person wants" : "people want"} to join a care team
            </h2>
          </div>
          <AccessRequests items={accessItems} />
        </Card>
      )}

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat icon={<Hourglass className="size-4" />} label="Waiting on other hospitals" value={waiting.length} note={waiting.length ? `Longest ${duration(longest)}` : "Nothing outstanding"} tone="sky" />
        <Stat icon={<AlertTriangle className="size-4" />} label="Needs your attention" value={attention.length} note="Failed, overdue, or ready to send" tone={attention.length ? "rose" : "slate"} />
        <Stat icon={<Inbox className="size-4" />} label="Records to review" value={toReview.length} note="Arrived, waiting on labels" tone={toReview.length ? "amber" : "slate"} />
        <Stat icon={<CheckCircle2 className="size-4" />} label="Filed this week" value={done.filter((x) => t - (x.r.filedAt ?? 0) < 7 * 86_400_000).length} note="On patient pages" tone="emerald" />
      </div>

      <Card>
        <CardHeader title="Active requests" subtitle={`${active.length} open · oldest first`} />
        {active.length === 0 ? (
          <EmptyState icon={<FileStack className="size-10" />} title="No open requests">
            New requests you send will show up here with live status.
          </EmptyState>
        ) : (
          <ul className="divide-y divide-slate-100">
            <li className="hidden grid-cols-[1.4fr_1.3fr_1.3fr_1fr_0.8fr_auto] gap-4 px-5 py-2 text-[11px] font-medium uppercase tracking-wide text-slate-400 lg:grid">
              <span>Patient</span>
              <span>Records requested</span>
              <span>Sent to</span>
              <span>Status</span>
              <span>Waiting</span>
              <span className="w-[8.5rem]" />
            </li>
            {active.map(({ r, patient, facility, contact, items, escalation, since }, i) => (
              <li
                key={r.id}
                style={{ "--i": Math.min(i, 8) } as React.CSSProperties}
                className={clsx(
                  "animate-stagger group relative grid grid-cols-1 gap-3 px-5 py-4 transition-colors hover:bg-slate-50/80 lg:grid-cols-[1.4fr_1.3fr_1.3fr_1fr_0.8fr_auto] lg:items-center lg:gap-4",
                  (r.status === "send_failed" || escalation) && "bg-rose-50/30",
                )}
              >
                <Link href={`/requests/${r.id}`} className="absolute inset-0" aria-label={`Open ${r.code}`} />
                <div className="min-w-0">
                  <p className="truncate font-medium text-slate-900">{patientName(patient)}</p>
                  <p className="text-xs text-slate-500">
                    Rm {patient.room} · {patient.mrn} · <span className="font-mono">{r.code}</span>
                  </p>
                </div>
                <div className="flex flex-wrap gap-1">
                  {items.slice(0, 2).map((i) => (
                    <span key={i.id} className="rounded-md bg-slate-100 px-2 py-0.5 text-xs text-slate-700">
                      {recordTypeLabel(i.recordType)}
                    </span>
                  ))}
                  {items.length > 2 && <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs text-slate-500">+{items.length - 2}</span>}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm text-slate-800">{facility.name}</p>
                  <p className="flex items-center gap-1.5 truncate text-xs text-slate-500">
                    <VerifiedBadge label="" /> {contact.name}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <StatusChip status={r.status} />
                  {escalation && (
                    <Badge tone="red" className="!bg-orange-50 !text-orange-700 !ring-orange-200">
                      <Timer className="size-3" aria-hidden />
                      {escalation.kind === "not_opened" ? "Not opened" : "No response"}
                    </Badge>
                  )}
                </div>
                <div className="text-sm">
                  {r.status === "draft" ? (
                    <span className="text-slate-400">Not sent yet</span>
                  ) : r.status === "records_sent" ? (
                    <span className="text-amber-700">Arrived {ago(r.recordsSentAt!, t)}</span>
                  ) : (
                    <span className={clsx("inline-flex items-center gap-1.5 font-semibold tabular", t - since > 24 * 3_600_000 ? "text-rose-600" : "text-slate-900")}>
                      <Clock className="size-3.5 text-slate-400" aria-hidden />
                      <Elapsed since={since} initialNow={t} />
                    </span>
                  )}
                </div>
                <div className="relative z-10 flex w-[8.5rem] items-center justify-end gap-1 lg:justify-end">
                  <QuickAction id={r.id} status={r.status} contactId={r.contactId} overdue={Boolean(escalation)} />
                  <ChevronRight className="hidden size-4 text-slate-300 group-hover:text-slate-500 lg:block" aria-hidden />
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card className="mt-6">
        <CardHeader title="Recently filed" subtitle="Checked against what the doctor ordered" />
        {done.length === 0 ? (
          <EmptyState title="Nothing filed yet" />
        ) : (
          <ul className="divide-y divide-slate-100">
            {done.slice(0, 6).map(({ r, patient, facility, items }) => {
              const cov = coverage(items, repo.segmentsFor(r.id));
              const followUps = repo.followUpsOf(r.id);
              return (
                <li key={r.id} className="relative flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3 hover:bg-slate-50/80">
                  <Link href={`/patients/${patient.id}#${r.code}`} className="absolute inset-0" aria-label={`Open ${patientName(patient)}`} />
                  <div className="min-w-[12rem] flex-1">
                    <p className="font-medium text-slate-900">{patientName(patient)}</p>
                    <p className="text-xs text-slate-500">
                      <span className="font-mono">{r.code}</span> · {facility.name} · filed {ago(r.filedAt!, t)}
                    </p>
                  </div>
                  {cov.gaps.length === 0 ? (
                    <Badge tone="emerald">All {cov.total} requested items received</Badge>
                  ) : (
                    <Badge tone="amber">
                      {cov.received} of {cov.total} received · {cov.gaps.length} gap{cov.gaps.length > 1 ? "s" : ""}
                    </Badge>
                  )}
                  {followUps.length > 0 && <Badge tone="sky">Follow-up {followUps.map((f) => f.code).join(", ")}</Badge>}
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      {hidden > 0 && (
        <p className="mt-4 flex items-center gap-1.5 text-xs text-slate-500">
          <Lock className="size-3.5" aria-hidden /> {hidden} more request{hidden > 1 ? "s" : ""} on this unit belong to patients you aren't on the care team for.{" "}
          <Link href="/patients" className="font-medium text-brand-700 hover:underline">
            Find a patient to request access
          </Link>
          .
        </p>
      )}
    </>
  );
}

function greetingName(name: string) {
  const parts = name.split(",")[0].split(" ");
  return parts[0] === "Dr." ? `Dr. ${parts[parts.length - 1]}` : parts[0];
}

function greeting(t: number) {
  const h = new Date(t).getHours();
  return h < 12 ? "morning" : h < 17 ? "afternoon" : "evening";
}

const STAT_TONES = {
  sky: "text-sky-700 bg-sky-50",
  rose: "text-rose-700 bg-rose-50",
  amber: "text-amber-700 bg-amber-50",
  emerald: "text-emerald-700 bg-emerald-50",
  slate: "text-slate-500 bg-slate-100",
};

function Stat({ icon, label, value, note, tone }: { icon: React.ReactNode; label: string; value: number; note: string; tone: keyof typeof STAT_TONES }) {
  return (
    <Card className="px-4 py-3.5">
      <div className="flex items-center gap-2 text-sm text-slate-600">
        <span className={clsx("flex size-7 items-center justify-center rounded-lg", STAT_TONES[tone])}>{icon}</span>
        {label}
      </div>
      <p className="mt-2 text-2xl font-semibold tabular text-slate-900">{value}</p>
      <p className="text-xs text-slate-500">{note}</p>
    </Card>
  );
}
