import Link from "next/link";
import { CheckCircle2, FileText, LinkIcon, Lock, ShieldCheck, Upload } from "lucide-react";
import { DocPreview } from "@/components/DocPreview";
import { Hsp2Upload, MarkOpened } from "@/components/hsp2/Hsp2Upload";
import { PortalAuth, PortalSignOut } from "@/components/hsp2/PortalAuth";
import { Card, CardHeader, Field, FrostPanel, RouteLine, Stamp, VerifiedBadge } from "@/components/ui";
import { now } from "@/lib/clock";
import { age, dateTime, isoDay, range } from "@/lib/format";
import { recordTypeLabel } from "@/lib/recordTypes";
import * as repo from "@/lib/repo";
import { currentPortalAccount, isGuestFor } from "@/lib/portalSession";
import { patientName } from "@/lib/workflow";

export default async function SecureLinkPage({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ account?: string }> }) {
  const { token } = await params;
  const { account: wantsAccount } = await searchParams;
  const r = repo.requestByToken(token);
  if (!r) {
    return (
      <FrostPanel className="mx-auto max-w-md px-8 py-10 text-center">
        <LinkIcon className="mx-auto size-8 text-ink-muted" />
        <h1 className="mt-3 font-display text-2xl text-violet">This link isn&apos;t valid</h1>
        <p className="mt-2 font-statement text-sm text-ink">A newer request may have replaced it. Check your email for the most recent link.</p>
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

  const account = await currentPortalAccount();
  const guest = await isGuestFor(token);
  if (!account && (!guest || wantsAccount)) {
    return (
      <div className="grid gap-6 lg:grid-cols-[1.05fr_0.95fr] lg:items-start">
        <FrostPanel className="px-6 py-8 sm:px-8 sm:py-10">
          <p className="text-label">Secure records request</p>
          <h1 className="mt-3 font-display text-[30px] leading-tight text-violet sm:text-[42px]">{home.name} is asking for records.</h1>
          <p className="mt-3 max-w-md font-statement text-base text-ink sm:text-lg">
            {`${requester?.name} sent this to ${contact.name} at ${facility.name}. Sign in or create an account to see the patient and what's needed.`}
          </p>
          <ul className="mt-6 space-y-3 text-sm text-ink">
            <li className="flex gap-2.5">
              <Upload className="mt-0.5 size-4 shrink-0 text-violet" aria-hidden />
              <span>Upload what they asked for right here. No faxing, no phone tag.</span>
            </li>
            <li className="flex gap-2.5">
              <ShieldCheck className="mt-0.5 size-4 shrink-0 text-violet" aria-hidden />
              <span>Everything you send stays on your account, so you can look back at it later.</span>
            </li>
            <li className="flex gap-2.5">
              <Lock className="mt-0.5 size-4 shrink-0 text-violet" aria-hidden />
              <span>Patient details never go out by email. They only show up after you sign in.</span>
            </li>
          </ul>
          <p className="mt-6 font-mono text-xs text-ink-muted tabular">{r.code}</p>
        </FrostPanel>

        <FrostPanel className="overflow-hidden">
          <PortalAuth token={token} email={contact.email} name={contact.name} organization={facility.name} />
        </FrostPanel>
      </div>
    );
  }

  return (
    <>
      <MarkOpened token={token} />

      <FrostPanel className="mb-8 overflow-hidden">
        <div className="px-6 py-8 sm:px-8 sm:py-10">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-label">Secure records request</p>
            {account ? (
              <PortalSignOut name={account.name} />
            ) : (
              <Link href={`/r/${token}?account=1`} className="text-xs font-medium text-violet hover:underline">
                Create an account
              </Link>
            )}
          </div>
          <h1 className="mt-3 max-w-2xl font-display text-[28px] leading-tight text-violet sm:text-[44px]">
            {home.shortName} needs records for a patient.
          </h1>
          <p className="mt-3 max-w-xl font-statement text-base text-ink sm:text-lg">
            Addressed to {contact.name} at {facility.name}.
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
                  Thanks{r.hsp2SenderName ? `, ${r.hsp2SenderName.split(" ")[0]}` : ""}. We have the records.
                </p>
                <Stamp kind="filed" />
              </div>
              <p className="mt-1 text-sm text-filed">
                {sent.length} file{sent.length === 1 ? "" : "s"} delivered to {home.shortName}
                {r.recordsSentAt && ` ${dateTime(r.recordsSentAt)}`}. There&apos;s nothing else you need to do.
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
          {!account && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-frost-line bg-muted-wash px-5 py-4">
              <div>
                <p className="text-sm font-medium text-ink">Want a record of what you&apos;ve sent?</p>
                <p className="text-xs text-ink-muted">An account keeps every request and delivery in one place. It&apos;s free for the releasing hospital.</p>
              </div>
              <Link href={`/r/${token}?account=1`} className="pressable inline-flex h-8 items-center justify-center rounded-control border border-frost-line bg-surface px-3 text-sm font-medium text-ink hover:bg-muted-wash">
                Create an account
              </Link>
            </div>
          )}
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
          <CardHeader title="Records requested" subtitle="Only what's listed here, please" />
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
          <CardHeader title="Universal Medical Request" subtitle={`Signed by the patient and attached by ${home.shortName}`} />
          <div className="p-4">
            <DocPreview doc={umrf} token={token} height="h-[30rem]" />
          </div>
        </Card>
      )}

      {!done && (
        <Hsp2Upload
          token={token}
          defaultSender={account?.name ?? contact.name}
        />
      )}
    </>
  );
}
