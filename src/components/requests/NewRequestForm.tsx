"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import { BadgeCheck, Camera, Check, FileSignature, Loader2, Plus, Search, Send, Trash2, Upload, X } from "lucide-react";
import { createRequestAction } from "@/app/actions";
import { Card, Label, VerifiedBadge, buttonClass, inputClass } from "@/components/ui";
import { ORDER_PRESETS, REQUESTABLE_TYPES } from "@/lib/recordTypes";
import type { Contact, Facility, User } from "@/lib/types";

interface PatientOption {
  id: string;
  name: string;
  room: string;
  mrn: string;
  reason: string;
  attendingId: string;
  historyNote: string | null;
}

interface Row {
  key: number;
  recordType: string;
  dateFrom: string;
  dateTo: string;
  note: string;
}

const yearsBefore = (iso: string, years: number) => `${Number(iso.slice(0, 4)) - years}${iso.slice(4)}`;

export function NewRequestForm({
  patients,
  doctors,
  nurses,
  facilities,
  today,
  initialPatientId,
  currentUserId,
}: {
  patients: PatientOption[];
  doctors: User[];
  nurses: User[];
  facilities: (Facility & { contacts: Contact[] })[];
  today: string;
  initialPatientId: string;
  currentUserId: string;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const keyRef = useRef(1);

  const initialPatient = patients.find((p) => p.id === initialPatientId);
  const [patientId, setPatientId] = useState(initialPatientId);
  const [doctorId, setDoctorId] = useState(initialPatient?.attendingId ?? doctors[0]?.id ?? "");
  const [nurseId, setNurseId] = useState(nurses.find((n) => n.id === currentUserId)?.id ?? nurses[0]?.id ?? "");
  const [orderNote, setOrderNote] = useState("");
  const [rows, setRows] = useState<Row[]>([]);
  const [query, setQuery] = useState("");
  const [facilityId, setFacilityId] = useState("");
  const [contactId, setContactId] = useState("");
  const [umrf, setUmrf] = useState<{ file: File; source: "upload" | "camera"; preview: string | null } | null>(null);
  const [useSample, setUseSample] = useState(false);

  const patient = patients.find((p) => p.id === patientId);
  const facility = facilities.find((f) => f.id === facilityId);
  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? facilities.filter((f) => `${f.name} ${f.shortName} ${f.city} ${f.kind}`.toLowerCase().includes(q)) : facilities;
  }, [facilities, query]);

  const addRow = (r: Partial<Row> = {}) =>
    setRows((rs) => [...rs, { key: keyRef.current++, recordType: r.recordType ?? "", dateFrom: r.dateFrom ?? yearsBefore(today, 1), dateTo: r.dateTo ?? today, note: r.note ?? ""}]);
  const updateRow = (key: number, patch: Partial<Row>) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const applyPreset = (id: string) => {
    const preset = ORDER_PRESETS.find((p) => p.id === id)!;
    setRows(preset.items.map((i) => ({ key: keyRef.current++, recordType: i.recordType, dateFrom: yearsBefore(today, i.yearsBack), dateTo: today, note: i.note ?? ""})));
  };

  const pickFacility = (f: Facility & { contacts: Contact[] }) => {
    setFacilityId(f.id);
    setContactId((f.contacts.find((c) => c.isPrimary) ?? f.contacts[0])?.id ?? "");
  };

  const onFile = (file: File | undefined, source: "upload" | "camera") => {
    if (!file) return;
    setUseSample(false);
    setUmrf({ file, source, preview: file.type.startsWith("image/") ? URL.createObjectURL(file) : null });
  };

  const ready = patientId && doctorId && rows.length > 0 && rows.every((r) => r.recordType) && facilityId && contactId && (umrf || useSample);

  const submit = () => {
    setError(null);
    const fd = new FormData();
    fd.set("patientId", patientId);
    fd.set("orderingDoctorId", doctorId);
    fd.set("nurseId", nurseId);
    fd.set("orderNote", orderNote);
    fd.set("facilityId", facilityId);
    fd.set("contactId", contactId);
    fd.set("items", JSON.stringify(rows.map(({ recordType, dateFrom, dateTo, note }) => ({ recordType, dateFrom, dateTo, note: note.trim() || null }))));
    if (useSample) fd.set("useSampleUmrf", "1");
    else if (umrf) {
      fd.set("umrf", umrf.file);
      fd.set("umrfSource", umrf.source);
    }
    start(async () => {
      const res = await createRequestAction(fd);
      if (res.ok) router.push(`/requests/${res.id}?sent=1`);
      else setError(res.error);
    });
  };

  return (
    <div className="space-y-4">
      <Section n={1} title="Patient & order">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Label htmlFor="patient">Patient</Label>
            <select
              id="patient" className={inputClass}
              value={patientId}
              onChange={(e) => {
                setPatientId(e.target.value);
                const p = patients.find((x) => x.id === e.target.value);
                if (p) setDoctorId(p.attendingId);
              }}
            >
              <option value="">Choose a patient…</option>
              {patients.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} · Rm {p.room} · {p.mrn}
                </option>
              ))}
            </select>
            {patient && (
              <p className="mt-1.5 text-xs text-ink-muted">
                {patient.reason}
                {patient.historyNote && <> · {patient.historyNote}</>}
              </p>
            )}
          </div>
          <div>
            <Label htmlFor="doctor">Ordering doctor</Label>
            <select id="doctor" className={inputClass} value={doctorId} onChange={(e) => setDoctorId(e.target.value)}>
              {doctors.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} · {d.title}
                </option>
              ))}
            </select>
          </div>
          <div>
            <Label htmlFor="nurse">Nurse</Label>
            <select id="nurse" className={inputClass} value={nurseId} onChange={(e) => setNurseId(e.target.value)}>
              {nurses.map((n) => (
                <option key={n.id} value={n.id}>
                  {n.name}
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-2">
            <Label htmlFor="order" hint="(optional, as written)">
              Doctor&apos;s order
            </Label>
            <textarea id="order" rows={2} className={inputClass} value={orderNote} onChange={(e) => setOrderNote(e.target.value)} placeholder="e.g. Obtain op notes and path from 2023 cholecystectomy at St. Agnes"/>
          </div>
        </div>
      </Section>

      <Section n={2} title="Records requested" subtitle="What the doctor asked for. Whatever comes back is checked against this list.">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <span className="text-xs text-ink-muted">Quick start:</span>
          {ORDER_PRESETS.map((p) => (
            <button key={p.id} type="button" onClick={() => applyPreset(p.id)} className="rounded-full border border-frost-line px-3 py-1 text-xs font-medium text-ink hover:border-violet/40 hover:bg-violet-wash">
              {p.label}
            </button>
          ))}
        </div>
        {rows.length === 0 ? (
          <button type="button" onClick={() => addRow()} className="flex w-full items-center justify-center gap-2 rounded-control border border-dashed border-frost-line py-6 text-sm text-ink-muted hover:border-violet hover:text-violet">
            <Plus className="size-4"/> Add a record type
          </button>
        ) : (
          <div className="space-y-2">
            {rows.map((r) => (
              <div key={r.key} className="grid gap-2 rounded-control border border-frost-line p-3 sm:grid-cols-[1.4fr_1fr_1fr_auto] sm:items-end">
                <div>
                  <span className="mb-1 block text-xs text-ink-muted">Record</span>
                  <select className={inputClass} value={r.recordType} onChange={(e) => updateRow(r.key, { recordType: e.target.value })}>
                    <option value="">Choose…</option>
                    {REQUESTABLE_TYPES.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <span className="mb-1 block text-xs text-ink-muted">From</span>
                  <input type="date" className={inputClass} value={r.dateFrom} max={r.dateTo} onChange={(e) => updateRow(r.key, { dateFrom: e.target.value })} />
                </div>
                <div>
                  <span className="mb-1 block text-xs text-ink-muted">To</span>
                  <input type="date" className={inputClass} value={r.dateTo} min={r.dateFrom} onChange={(e) => updateRow(r.key, { dateTo: e.target.value })} />
                </div>
                <button type="button" onClick={() => setRows((rs) => rs.filter((x) => x.key !== r.key))} className="flex size-9 items-center justify-center rounded-control text-ink-muted hover:bg-rose-wash hover:text-rose" aria-label="Remove">
                  <Trash2 className="size-4"/>
                </button>
                <input className={clsx(inputClass, "sm:col-span-3")} value={r.note} onChange={(e) => updateRow(r.key, { note: e.target.value })} placeholder="Detail (optional), e.g. CT abdomen/pelvis"/>
              </div>
            ))}
            <button type="button" onClick={() => addRow()} className="inline-flex items-center gap-1 text-sm font-medium text-violet hover:text-violet">
              <Plus className="size-4"/> Add another
            </button>
          </div>
        )}
      </Section>

      <Section n={3} title="Send to" subtitle="Verified hospitals and contacts only.">
        {facility ? (
          <div className="rounded-control border border-violet/30 bg-violet-wash/40 p-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="flex items-center gap-2 font-medium text-ink">
                  {facility.name} <VerifiedBadge />
                </p>
                <p className="text-xs text-ink-muted">
                  {facility.kind} · {facility.address}
                </p>
              </div>
              <button type="button" onClick={() => setFacilityId("")} className="text-xs font-medium text-violet hover:underline">
                Change
              </button>
            </div>
            <div className="mt-3 space-y-1.5">
              {facility.contacts.map((c) => (
                <label key={c.id} className={clsx("flex cursor-pointer items-center gap-3 rounded-control border bg-surface px-3 py-2", contactId === c.id ? "border-violet ring-2 ring-violet/20": "border-frost-line")}>
                  <input type="radio" name="contact" className="accent-violet" checked={contactId === c.id} onChange={() => setContactId(c.id)} />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium text-ink">
                      {c.name} {c.isPrimary ? <span className="ml-1 text-xs font-normal text-ink-muted">primary</span> : null}
                    </span>
                    <span className="block truncate text-xs text-ink-muted">
                      {c.title} · {c.email}
                    </span>
                  </span>
                  <BadgeCheck className="size-4 text-violet" aria-label="Verified contact"/>
                </label>
              ))}
            </div>
          </div>
        ) : (
          <>
            <div className="relative mb-2">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-muted"/>
              <input className={clsx(inputClass, "pl-9")} value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search hospitals, clinics, cities…"/>
            </div>
            <ul className="max-h-72 divide-y divide-frost-line overflow-y-auto rounded-control border border-frost-line">
              {matches.map((f) => (
                <li key={f.id}>
                  <button type="button" onClick={() => pickFacility(f)} className="flex w-full items-center gap-3 px-3 py-2.5 text-left hover:bg-muted-wash">
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium text-ink">{f.name}</span>
                      <span className="block text-xs text-ink-muted">
                        {f.kind} · {f.city}, {f.state} · {f.contacts.length} contact{f.contacts.length === 1 ? "": "s"}
                      </span>
                    </span>
                    <VerifiedBadge />
                  </button>
                </li>
              ))}
              {matches.length === 0 && <li className="px-3 py-6 text-center text-sm text-ink-muted">No verified facility matches. Ask Serona support to verify a new one.</li>}
            </ul>
          </>
        )}
      </Section>

      <Section n={4} title="Universal Medical Request form" subtitle="Take a photo of the signed paper form, or upload the PDF.">
        {umrf || useSample ? (
          <div className="flex items-center gap-3 rounded-control border border-filed/30 bg-filed-wash/50 p-3">
            {umrf?.preview ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={umrf.preview} alt="" className="size-14 rounded object-cover ring-1 ring-frost-line"/>
            ) : (
              <span className="flex size-14 items-center justify-center rounded bg-surface ring-1 ring-frost-line">
                <FileSignature className="size-6 text-filed"/>
              </span>
            )}
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-1.5 truncate text-sm font-medium text-ink">
                <Check className="size-4 text-filed"/> {useSample ? "Universal Medical Request form (generated)": umrf!.file.name}
              </p>
              <p className="text-xs text-ink-muted">{useSample ? "Filled in from this request and signed by the patient": umrf!.source === "camera"? "Photo from camera": "Uploaded file" }</p>
            </div>
            <button type="button" onClick={() => (setUmrf(null), setUseSample(false))} className="rounded p-1 text-ink-muted hover:bg-surface hover:text-ink" aria-label="Remove">
              <X className="size-4"/>
            </button>
          </div>
        ) : (
          <div className="grid gap-2 sm:grid-cols-3">
            <label className={clsx(buttonClass("secondary", "lg"), "cursor-pointer")}>
              <Camera className="size-5"/> Take photo
              <input type="file" accept="image/*" capture="environment" className="sr-only" onChange={(e) => onFile(e.target.files?.[0], "camera")} />
            </label>
            <label className={clsx(buttonClass("secondary", "lg"), "cursor-pointer")}>
              <Upload className="size-5"/> Choose file
              <input type="file" accept="application/pdf,image/*" className="sr-only" onChange={(e) => onFile(e.target.files?.[0], "upload")} />
            </label>
            <button type="button" onClick={() => setUseSample(true)} className={buttonClass("ghost", "lg")}>
              <FileSignature className="size-5"/> Generate the form
            </button>
          </div>
        )}
      </Section>

      {error && <p className="rounded-control bg-rose-wash px-4 py-3 text-sm text-rose">{error}</p>}

      <div className="sticky bottom-4 z-10 flex items-center justify-between gap-3 rounded-panel border border-frost-line bg-surface/95 px-4 py-3 shadow-lift backdrop-blur">
        <p className="text-sm text-ink-muted">
          {ready ? (
            <>
              Sends a secure link to <span className="font-medium text-ink">{facility?.contacts.find((c) => c.id === contactId)?.name}</span>
            </>
          ) : (
 "Fill in all four steps to send")}
        </p>
        <button type="button" disabled={!ready || pending} onClick={submit} className={buttonClass("primary", "md")}>
          {pending ? <Loader2 className="size-4 animate-spin"/> : <Send className="size-4"/>} Send request
        </button>
      </div>
    </div>
  );
}

function Section({ n, title, subtitle, children }: { n: number; title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <Card className="p-5">
      <div className="mb-4 flex items-start gap-3">
        <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-violet-solid text-xs font-semibold text-on-solid">{n}</span>
        <div>
          <h2 className="font-semibold text-ink">{title}</h2>
          {subtitle && <p className="text-sm text-ink-muted">{subtitle}</p>}
        </div>
      </div>
      {children}
    </Card>
  );
}
