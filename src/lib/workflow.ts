import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { all, get, insert, run, transaction, update } from "./db";
import { flagReasonMeta } from "./flagReasons";
import { newId, newToken } from "./ids";
import { escalationSettings, now } from "./clock";
import { getClassifier, type ClassificationResult } from "./classifier";
import { extractPdfPages } from "./classifier/pdfText";
import { coverage, matchItem } from "./coverage";
import { recordTypeLabel } from "./recordTypes";
import { escalationFor } from "./status";
import { deliverSecureLink } from "./services/delivery";
import { sendEmail } from "./services/email";
import { notifyUsers } from "./services/notify";
import { guessMime, saveFile } from "./services/storage";
import * as repo from "./repo";
import type { DocumentSource, EventType, FlagReason, FlagType, Patient, RecordRequest, RequestItem, User } from "./types";

export const patientName = (p: Pick<Patient, "firstName" | "lastName">) => `${p.firstName} ${p.lastName}`;
export const patientShort = (p: Pick<Patient, "firstName" | "lastName">) => `${p.firstName[0]}. ${p.lastName}`;
const initials = (p: Pick<Patient, "firstName" | "lastName">) => `${p.firstName[0]}.${p.lastName[0]}.`;

function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  return `${salt}:${scryptSync(password, salt, 32).toString("hex")}`;
}

function passwordMatches(password: string, stored: string) {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  const expected = Buffer.from(hash, "hex");
  const actual = scryptSync(password, salt, expected.length);
  return timingSafeEqual(expected, actual);
}

/** Someone at another hospital creates a login for the secure portal. */
export function createPortalAccount(input: { name: string; email: string; organization?: string; password: string }) {
  const email = input.email.trim().toLowerCase();
  if (!input.name.trim()) throw new Error("Add your name.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("That email address doesn't look right.");
  if (input.password.length < 8) throw new Error("Use at least 8 characters for your password.");
  if (repo.portalAccountByEmail(email)) throw new Error("There's already an account with that email. Try signing in.");
  const id = newId("pa");
  insert("portalAccounts", { id, name: input.name.trim(), email, organization: input.organization?.trim() || null, passwordHash: hashPassword(input.password), createdAt: now() });
  return id;
}

/** Returns the account id when the email and password match, otherwise null. */
export function checkPortalLogin(email: string, password: string): string | null {
  const account = repo.portalAccountByEmail(email);
  return account && passwordMatches(password, account.passwordHash) ? account.id : null;
}

export interface Actor {
  name: string;
  id?: string | null;
}

export function logEvent(e: {
  type: EventType;
  message: string;
  actor: Actor;
  requestId?: string | null;
  patientId?: string | null;
  detail?: string | null;
  at?: number;
}) {
  insert("events", {
    id: newId("ev"),
    requestId: e.requestId ?? null,
    patientId: e.patientId ?? null,
    at: e.at ?? now(),
    type: e.type,
    actorName: e.actor.name,
    actorId: e.actor.id ?? null,
    message: e.message,
    detail: e.detail ?? null,
  });
}

function load(requestId: string) {
  const request = repo.requestById(requestId);
  if (!request) throw new Error(`Request ${requestId} not found`);
  const patient = repo.patientById(request.patientId)!;
  const facility = repo.facilityById(request.facilityId)!;
  const contact = repo.contactById(request.contactId)!;
  return { request, patient, facility, contact };
}

/** Unit clerks on the care team, plus whoever created the request. */
function clerksFor(request: RecordRequest): string[] {
  const team = repo.careTeam(request.patientId);
  return [request.createdById, ...team.filter((u) => u.role === "uc").map((u) => u.id)].filter((id) => repo.userById(id)?.role === "uc");
}

function requesterEmail(request: RecordRequest) {
  const creator = repo.userById(request.createdById);
  const uc = creator?.role === "uc"? creator : repo.userById(clerksFor(request)[0] ?? "") ?? creator;
  return uc!;
}

export function grantAccess(patientId: string, userId: string, by: User | null, opts: { at?: number; note?: string; silent?: boolean } = {}) {
  if (repo.hasAccess(userId, patientId)) return false;
  const at = opts.at ?? now();
  insert("accessGrants", { id: newId("ag"), patientId, userId, grantedById: by?.id ?? null, grantedAt: at, note: opts.note ?? null });
  // Sharing directly also answers any open request from that person, so it doesn't linger for the rest of the team.
  if (by) {
    run("UPDATE accessRequests SET status = 'approved', decidedById = :by, decidedAt = :at WHERE patientId = :patientId AND requesterId = :userId AND status = 'pending'", {
      by: by.id,
      at,
      patientId,
      userId,
    });
  }
  if (by && !opts.silent) {
    const patient = repo.patientById(patientId)!;
    const user = repo.userById(userId)!;
    logEvent({
      type: "access_granted",
      patientId,
      actor: by,
      at,
      message: `${by.name} shared this patient's records with ${user.name} (${user.title})`,
      detail: opts.note,
    });
    notifyUsers([userId], {
      kind: "access_granted",
      title: `${by.name} shared a patient with you`,
      body: `You now have access to ${patientName(patient)}'s outside records.${opts.note ? ` "${opts.note}"` : ""}`,
      href: `/patients/${patientId}`,
      patientId,
      at,
    });
  }
  return true;
}

export type AccessResult = { ok: true; id: string } | { ok: false; error: string };

/**
 * Someone who isn't on the care team asks to join it. The whole team is notified (anyone on it can approve),
 * and the attending gets a email so it isn't missed on a busy shift.
 */
export function requestAccess(patientId: string, requester: User, input: { reason: string; note?: string | null }, opts: { at?: number } = {}): AccessResult {
  const patient = repo.patientById(patientId);
  if (!patient) return { ok: false, error: "Patient not found." };
  if (repo.hasAccess(requester.id, patientId)) return { ok: false, error: "You're already on this care team." };
  const reason = input.reason.trim();
  if (!reason) return { ok: false, error: "Pick a reason so the team knows why." };

  const open = repo.latestAccessRequest(requester.id, patientId);
  if (open?.status === "pending") return { ok: true, id: open.id };

  const at = opts.at ?? now();
  const id = newId("ar");
  const note = input.note?.trim() || null;
  transaction(() => {
    insert("accessRequests", { id, patientId, requesterId: requester.id, reason, note, status: "pending", createdAt: at });
    logEvent({
      type: "access_requested",
      patientId,
      actor: requester,
      at,
      message: `${requester.name} (${requester.title}) asked to join the care team`,
      detail: note ? `${reason}. ${note}` : reason,
    });
    const team = repo.careTeam(patientId);
    notifyUsers(
      team.map((u) => u.id),
      {
        kind: "access_request",
        title: `${requester.name} asked to join ${patientShort(patient)}'s care team`,
        body: `${reason}${note ? `: ${note}` : ""}. Approve or deny from the patient page.`,
        href: `/patients/${patientId}#care-team`,
        patientId,
        at,
      },
    );
    const attending = team.find((u) => u.id === patient.attendingId) ?? team.find((u) => u.role === "doctor");
    if (attending) {
      sendEmail({
        side: "hsp1",
        toName: attending.name,
        toEmail: attending.email,
        subject: `Care team request: ${initials(patient)}`,
        body: `${requester.name} (${requester.title}) asked to be added to the care team for patient ${initials(patient)}.\n\nReason: ${reason}${note ? `\nNote: ${note}` : ""}\n\nAnyone on the care team can approve or deny. Patient details stay inside Serona.`,
        ctaLabel: "Review request",
        ctaHref: `/patients/${patientId}#care-team`,
        at,
      });
    }
  });
  return { ok: true, id };
}

/** A care-team member approves or denies a pending request. Approving adds the person to the team. */
export function decideAccess(requestId: string, decision: "approve" | "deny", decider: User, opts: { at?: number } = {}): AccessResult {
  const req = repo.accessRequestById(requestId);
  if (!req) return { ok: false, error: "Request not found." };
  if (!repo.hasAccess(decider.id, req.patientId)) return { ok: false, error: "Only someone on the care team can decide." };
  if (req.status !== "pending") return { ok: true, id: req.id };
  const requester = repo.userById(req.requesterId);
  const patient = repo.patientById(req.patientId);
  if (!requester || !patient) return { ok: false, error: "Request is out of date." };
  const at = opts.at ?? now();

  transaction(() => {
    if (decision === "approve") {
      grantAccess(req.patientId, requester.id, decider, { at, note: `Requested: ${req.reason}` });
      return;
    }
    update("accessRequests", req.id, { status: "denied", decidedById: decider.id, decidedAt: at });
    logEvent({
      type: "access_denied",
      patientId: patient.id,
      actor: decider,
      at,
      message: `${decider.name} declined ${requester.name}'s request to join the care team`,
    });
    notifyUsers([requester.id], {
      kind: "access_denied",
      title: `Care team request declined: ${patientShort(patient)}`,
      body: `${decider.name} declined your request. If this is a mistake, ask them directly or send a new request with more detail.`,
      href: `/patients/${patient.id}`,
      patientId: patient.id,
      at,
    });
  });
  return { ok: true, id: req.id };
}

function nextCode(): string {
  const row = get<{ code: string }>("SELECT code FROM requests ORDER BY CAST(SUBSTR(code, 4) AS INTEGER) DESC LIMIT 1");
  const n = row ? Number(row.code.slice(3)) + 1 : 1040;
  return `SR-${n}`;
}

export interface UploadedFile {
  bytes: Uint8Array;
  filename: string;
  mimeType: string;
}

function storeDocument(
  file: UploadedFile,
  meta: { requestId: string; patientId: string; kind: "umrf" | "received"; source: DocumentSource; uploadedBy: string; at: number },
) {
  const mimeType = file.mimeType || guessMime(file.filename);
  const pageCount = mimeType === "application/pdf"? extractPdfPages(file.bytes).pageCount : 1;
  const id = newId("doc");
  insert("documents", {
    id,
    requestId: meta.requestId,
    patientId: meta.patientId,
    kind: meta.kind,
    filename: file.filename,
    mimeType,
    size: file.bytes.byteLength,
    storedName: saveFile(file.bytes, file.filename),
    pageCount,
    source: meta.source,
    uploadedAt: meta.at,
    uploadedBy: meta.uploadedBy,
  });
  return { id, pageCount, mimeType };
}

export interface NewRequestInput {
  patientId: string;
  facilityId: string;
  contactId: string;
  orderingDoctorId: string;
  nurseId?: string | null;
  orderNote?: string | null;
  items: { recordType: string; dateFrom: string; dateTo: string; note?: string | null }[];
  umrf: (UploadedFile & { source: DocumentSource }) | { reuseDocumentId: string };
  parentId?: string | null;
}

export function createRequest(input: NewRequestInput, actor: User, opts: { at?: number; send?: boolean } = {}): string {
  const at = opts.at ?? now();
  const id = newId("req");
  const code = nextCode();
  return transaction(() => {
    insert("requests", {
      id,
      code,
      patientId: input.patientId,
      facilityId: input.facilityId,
      contactId: input.contactId,
      status: "draft",
      createdById: actor.id,
      orderingDoctorId: input.orderingDoctorId,
      nurseId: input.nurseId ?? null,
      orderNote: input.orderNote ?? null,
      createdAt: at,
      attempts: 0,
      token: newToken(),
      parentId: input.parentId ?? null,
    });
    input.items.forEach((item, position) =>
      insert("requestItems", { id: newId("it"), requestId: id, recordType: item.recordType, dateFrom: item.dateFrom, dateTo: item.dateTo, note: item.note || null, position }),
    );
    const umrfId =
 "reuseDocumentId"in input.umrf
        ? input.umrf.reuseDocumentId
        : storeDocument(input.umrf, { requestId: id, patientId: input.patientId, kind: "umrf", source: input.umrf.source, uploadedBy: actor.name, at }).id;
    update("requests", id, { umrfDocumentId: umrfId });

    for (const userId of [actor.id, input.orderingDoctorId, input.nurseId]) {
      if (userId) grantAccess(input.patientId, userId, null, { at });
    }

    const facility = repo.facilityById(input.facilityId)!;
    logEvent({
      type: "created",
      requestId: id,
      patientId: input.patientId,
      actor,
      at,
      message: input.parentId
        ? `Follow-up prepared for ${facility.name}`
        : `Request created for ${facility.name} with signed UMRF attached`,
    });

    if (opts.send) dispatch(id, actor, "initial", { at });
    return id;
  });
}

export type DispatchKind = "initial" | "resend" | "reminder";

/** Sends (or re-sends) the secure link to an HSP2 contact and records the attempt. */
export function dispatch(requestId: string, actor: Actor, kind: DispatchKind, opts: { contactId?: string; at?: number } = {}) {
  const at = opts.at ?? now();
  let { request, patient, facility, contact } = load(requestId);
  if (opts.contactId && opts.contactId !== contact.id) {
    const next = repo.contactById(opts.contactId);
    if (!next || next.facilityId !== facility.id) throw new Error("Contact is not part of this facility's verified directory");
    update("requests", requestId, { contactId: next.id });
    contact = next;
  }

  const attempt = request.attempts + 1;
  const result = deliverSecureLink(contact);
  const to = `${contact.name} (${contact.department})`;

  if (!result.ok) {
    update("requests", requestId, { status: "send_failed", failureReason: result.reason, attempts: attempt, lastSentAt: at });
    logEvent({ type: "send_failed", requestId, patientId: patient.id, actor: { name: "Serona delivery"}, at, message: `Attempt ${attempt} to ${to} failed`, detail: result.reason });
    notifyUsers(clerksFor(request), {
      kind: "send_failed",
      title: `Send failed: ${request.code}`,
      body: `${facility.shortName} didn't receive the request for ${patientShort(patient)}. Resend or pick another contact.`,
      href: `/requests/${requestId}`,
      requestId,
      patientId: patient.id,
      at,
    });
    const uc = requesterEmail(request);
    sendEmail({
      side: "hsp1",
      toName: uc.name,
      toEmail: uc.email,
      subject: `Delivery failed: ${request.code} to ${facility.shortName}`,
      body: `We couldn't deliver records request ${request.code} to ${to} at ${facility.name}.\n\n${result.reason}\n\nYou can resend in one tap, or choose a different verified contact.`,
      ctaLabel: "Resend request",
      ctaHref: `/requests/${requestId}`,
      requestId,
      at,
    });
    return result;
  }

  const status = request.status === "opened"? "opened": "sent";
  update("requests", requestId, {
    status,
    attempts: attempt,
    lastSentAt: at,
    nudgedAt: at,
    escalatedAt: null,
    failureReason: null,
    sentAt: request.sentAt ?? at,
  });

  const type: EventType = kind === "initial"? "sent": kind === "reminder"? "reminder": "resent";
  const verb = kind === "initial"? "Sent": kind === "reminder"? "Reminder sent": "Resent";
  logEvent({
    type,
    requestId,
    patientId: patient.id,
    actor,
    at,
    message: `${verb} to ${to} at ${facility.shortName}${attempt > 1 ? ` (attempt ${attempt})` : ""}`,
    detail: `Secure link delivered to ${contact.email}`,
  });

  const home = repo.homeFacility();
  const subject =
    kind === "reminder"? `Reminder: records request ${request.code} is still waiting`
      : kind === "resend"? `Records request ${request.code} from ${home.shortName} (resent)`
        : `New records request ${request.code} from ${home.shortName}`;
  const lead =
    kind === "reminder"? `${home.name} is still waiting on records for patient ${initials(patient)} (request ${request.code}). The patient is currently admitted and care is waiting on these records.`
      : `${home.name} (5 West) is requesting medical records for patient ${initials(patient)}, who is currently admitted. The signed Universal Medical Request is attached.`;
  sendEmail({
    side: "hsp2",
    toName: contact.name,
    toEmail: contact.email,
    subject,
    body: `Hi ${contact.name.split(" ")[0]},\n\n${lead}\n\nOpen the secure link, sign in or create an account, and upload the records. Patient details are only shown behind the link, never in email.\n\nThis link was sent to you as a verified contact for ${facility.name}.`,
    ctaLabel: "Open secure request",
    ctaHref: `/r/${request.token}`,
    requestId,
    at,
  });
  return result;
}

export function sendDraft(requestId: string, actor: User) {
  const { request } = load(requestId);
  if (request.status !== "draft") return;
  dispatch(requestId, actor, "initial");
}

export function resend(requestId: string, actor: User, opts: { contactId?: string; reminder?: boolean } = {}) {
  const { request } = load(requestId);
  const kind: DispatchKind = opts.reminder && (request.status === "sent"|| request.status === "opened") ? "reminder": "resend";
  return dispatch(requestId, actor, kind, { contactId: opts.contactId });
}

/** The HSP2 contact opened the secure link. */
export function markOpened(token: string, opts: { at?: number } = {}) {
  const request = repo.requestByToken(token);
  if (!request || !["sent", "send_failed"].includes(request.status)) return false;
  const at = opts.at ?? now();
  const { patient, facility, contact } = load(request.id);
  update("requests", request.id, { status: "opened", openedAt: at, nudgedAt: at, escalatedAt: null, failureReason: null, sentAt: request.sentAt ?? at });
  logEvent({ type: "opened", requestId: request.id, patientId: patient.id, actor: { name: contact.name }, at, message: `Opened by ${contact.name} at ${facility.shortName}` });
  notifyUsers(clerksFor(request), {
    kind: "opened",
    title: `${facility.shortName} opened ${request.code}`,
    body: `${contact.name} is looking at the request for ${patientShort(patient)}.`,
    href: `/requests/${request.id}`,
    requestId: request.id,
    patientId: patient.id,
    at,
  });
  const uc = requesterEmail(request);
  sendEmail({
    side: "hsp1",
    toName: uc.name,
    toEmail: uc.email,
    subject: `${facility.shortName} opened ${request.code}`,
    body: `${contact.name} (${contact.department}, ${facility.name}) opened your records request for ${patientShort(patient)}. We'll let you know the moment records are sent.`,
    ctaLabel: "View request",
    ctaHref: `/requests/${request.id}`,
    requestId: request.id,
    at,
  });
  return true;
}

export function simulateFailure(requestId: string) {
  const { request, patient, facility, contact } = load(requestId);
  if (!["sent", "draft"].includes(request.status)) return;
  const at = now();
  const reason = `Delivery to ${contact.email} bounced: the recipient mail server did not respond after 3 attempts.`;
  update("requests", requestId, { status: "send_failed", failureReason: reason, lastSentAt: at, attempts: Math.max(1, request.attempts) });
  logEvent({ type: "send_failed", requestId, patientId: patient.id, actor: { name: "Serona delivery"}, at, message: `Delivery to ${contact.name} (${contact.department}) failed`, detail: reason });
  notifyUsers(clerksFor(request), {
    kind: "send_failed",
    title: `Send failed: ${request.code}`,
    body: `${facility.shortName} didn't receive the request for ${patientShort(patient)}. Resend or pick another contact.`,
    href: `/requests/${requestId}`,
    requestId,
    patientId: patient.id,
    at,
  });
  const uc = requesterEmail(request);
  sendEmail({
    side: "hsp1",
    toName: uc.name,
    toEmail: uc.email,
    subject: `Delivery failed: ${request.code} to ${facility.shortName}`,
    body: `We couldn't deliver records request ${request.code} to ${contact.name} at ${facility.name}.\n\n${reason}\n\nYou can resend in one tap, or choose a different verified contact.`,
    ctaLabel: "Resend request",
    ctaHref: `/requests/${requestId}`,
    requestId,
    at,
  });
}

export type IncomingFile = UploadedFile & { source?: DocumentSource };
export type ClassifiedFile = { file: IncomingFile; result: ClassificationResult };

/** HSP2 uploads records through the secure link and marks them sent. */
export async function submitRecords(token: string, files: IncomingFile[], sender: { name: string; note?: string | null }) {
  const classifier = getClassifier();
  const classified = await Promise.all(
    files.map(async (file) => ({
      file,
      result: await classifier.classify({ filename: file.filename, mimeType: file.mimeType || guessMime(file.filename), bytes: file.bytes }),
    })),
  );
  recordSubmission(token, classified, sender);
}

export function recordSubmission(token: string, classified: ClassifiedFile[], sender: { name: string; note?: string | null }, opts: { at?: number } = {}) {
  const request = repo.requestByToken(token);
  if (!request) throw new Error("Unknown link");
  if (!["sent", "opened", "send_failed"].includes(request.status)) throw new Error("This request is no longer accepting uploads");
  if (classified.length === 0) throw new Error("Attach at least one file");

  if (request.status !== "opened") markOpened(token, { at: opts.at });
  const at = opts.at ?? now();
  const { patient, facility } = load(request.id);
  const files = classified.map((c) => c.file);

  let pages = 0;
  transaction(() => {
    for (const { file, result } of classified) {
      const doc = storeDocument(file, { requestId: request.id, patientId: patient.id, kind: "received", source: file.source ?? "hsp2", uploadedBy: `${sender.name}, ${facility.shortName}`, at });
      pages += doc.pageCount;
      for (const s of result.segments) {
        insert("segments", {
          id: newId("sg"),
          documentId: doc.id,
          requestId: request.id,
          patientId: patient.id,
          pageStart: s.pageStart,
          pageEnd: s.pageEnd,
          suggestedType: s.recordType,
          confidence: s.confidence,
          suggestedDate: s.documentDate,
          rationale: s.rationale,
          recordType: s.recordType,
          documentDate: s.documentDate,
          status: "pending",
        });
      }
    }
    update("requests", request.id, { status: "records_sent", recordsSentAt: at, hsp2Note: sender.note || null, hsp2SenderName: sender.name, escalatedAt: null });
    logEvent({
      type: "records_sent",
      requestId: request.id,
      patientId: patient.id,
      actor: { name: sender.name },
      at,
      message: `${facility.shortName} sent ${files.length} file${files.length === 1 ? "": "s"} (${pages} page${pages === 1 ? "": "s"})`,
      detail: sender.note || null,
    });

    notifyUsers(
      repo.careTeam(patient.id).map((u) => u.id),
      {
        kind: "records_arrived",
        title: `Records arrived: ${patientShort(patient)}`,
        body: `${facility.shortName} sent ${pages} page${pages === 1 ? "": "s"} for ${request.code}. Confirm the labels to file them on the patient page.`,
        href: `/requests/${request.id}/review`,
        requestId: request.id,
        patientId: patient.id,
        at,
      },
    );
    const uc = requesterEmail(request);
    sendEmail({
      side: "hsp1",
      toName: uc.name,
      toEmail: uc.email,
      subject: `Records received for ${request.code}`,
      body: `${sender.name} at ${facility.name} sent ${files.length} file${files.length === 1 ? "": "s"} (${pages} pages) for ${patientShort(patient)}.${sender.note ? `\n\nTheir note: "${sender.note}"` : ""}\n\nReview the suggested labels to file them on the patient page.`,
      ctaLabel: "Review records",
      ctaHref: `/requests/${request.id}/review`,
      requestId: request.id,
      at,
    });
    const contact = repo.contactById(request.contactId)!;
    sendEmail({
      side: "hsp2",
      toName: contact.name,
      toEmail: contact.email,
      subject: `Delivered: records for request ${request.code}`,
      body: `Thanks, ${sender.name.split(" ")[0]}. ${repo.homeFacility().name} has received ${files.length} file${files.length === 1 ? "": "s"} for request ${request.code}. No need to call to confirm; they've been notified.`,
      requestId: request.id,
      at,
    });
  });
}

export interface LabelDecision {
  segmentId: string;
  recordType: string;
  documentDate: string | null;
}

/** Applies the reviewer's confirmed labels and files everything to the patient page. */
export function fileRecords(requestId: string, decisions: LabelDecision[], actor: User, opts: { at?: number } = {}) {
  const at = opts.at ?? now();
  const { request, patient, facility } = load(requestId);
  if (request.status !== "records_sent") throw new Error("Nothing to file on this request");
  const items = repo.itemsFor(requestId);

  transaction(() => {
    for (const d of decisions) {
      const item = matchItem(items, d.recordType, d.documentDate);
      update("segments", d.segmentId, {
        recordType: d.recordType,
        documentDate: d.documentDate || null,
        status: "filed",
        requestItemId: item?.id ?? null,
        reviewedById: actor.id,
        reviewedAt: at,
      });
    }
    update("requests", requestId, { status: "filed", filedAt: at });

    const cov = coverage(items, repo.segmentsFor(requestId));
    const corrected = decisions.filter((d) => {
      const s = get<{ suggestedType: string }>("SELECT suggestedType FROM segments WHERE id = :id", { id: d.segmentId });
      return s && s.suggestedType !== d.recordType;
    }).length;
    const gapText = cov.gaps.length
      ? `Missing: ${cov.gaps.map((g) => recordTypeLabel(g.item.recordType)).join(", ")}.`
      : "Everything requested was received.";
    logEvent({
      type: "filed",
      requestId,
      patientId: patient.id,
      actor,
      at,
      message: `Filed ${decisions.length} document${decisions.length === 1 ? "": "s"} to the patient page (${cov.received} of ${cov.total} requested items)`,
      detail: `${corrected ? `${corrected} label${corrected === 1 ? "": "s"} corrected during review. ` : ""}${gapText}`,
    });
    notifyUsers(
      repo.careTeam(patient.id).filter((u) => u.id !== actor.id).map((u) => u.id),
      {
        kind: "filed",
        title: `Outside records filed: ${patientShort(patient)}`,
        body: `${cov.received} of ${cov.total} requested items from ${facility.shortName} are on the patient page. ${gapText}`,
        href: `/patients/${patient.id}#${request.code}`,
        requestId,
        patientId: patient.id,
        at,
      },
    );
  });
}

export interface FlagInput {
  type: FlagType;
  reason?: FlagReason | null;
  itemIds: string[];
  extraItems: { recordType: string; dateFrom: string; dateTo: string; note?: string | null }[];
  note: string;
}

/** A clinician says the records are wrong or incomplete; prepares a linked follow-up for the clerk to send. */
export function flagRequest(requestId: string, input: FlagInput, actor: User, opts: { at?: number } = {}): string {
  const at = opts.at ?? now();
  const { request, patient, facility } = load(requestId);
  const items = repo.itemsFor(requestId);
  const carried = items
    .filter((i) => input.itemIds.includes(i.id))
    .map((i: RequestItem) => ({ recordType: i.recordType, dateFrom: i.dateFrom, dateTo: i.dateTo, note: i.note }));
  const followItems = [...carried, ...input.extraItems];
  if (followItems.length === 0) throw new Error("Choose at least one record to ask for again");

  return transaction(() => {
    const reason = flagReasonMeta(input.reason);
    update("requests", requestId, { flagType: input.type, flagReason: reason?.id ?? null, flagNote: input.note || null, flaggedById: actor.id, flaggedAt: at });
    const label = input.type === "incorrect"? "incorrect records": "more records needed";
    logEvent({
      type: "flagged",
      requestId,
      patientId: patient.id,
      actor,
      at,
      message: `${actor.name} flagged this set: ${reason ? reason.label.toLowerCase() : label}${reason?.quarantine ? ". These pages are hidden from the chart": "" }`,
      detail: input.note || null,
    });

    const childId = createRequest(
      {
        patientId: patient.id,
        facilityId: facility.id,
        contactId: request.contactId,
        orderingDoctorId: request.orderingDoctorId,
        nurseId: request.nurseId,
        orderNote: `Follow-up to ${request.code}${input.note ? `: ${input.note}` : ""}`,
        items: followItems,
        umrf: { reuseDocumentId: request.umrfDocumentId! },
        parentId: request.id,
      },
      actor,
      { at },
    );
    const child = repo.requestById(childId)!;
    logEvent({
      type: "followup_created",
      requestId,
      patientId: patient.id,
      actor,
      at,
      message: `Follow-up ${child.code} prepared with ${followItems.length} item${followItems.length === 1 ? "": "s"}`,
    });
    notifyUsers(clerksFor(request), {
      kind: "followup",
      title: `Follow-up ready to send: ${child.code}`,
      body: `${actor.name} flagged ${request.code} for ${patientShort(patient)} (${label}). Everything is filled in. Review and send.`,
      href: `/requests/${childId}`,
      requestId: childId,
      patientId: patient.id,
      at,
    });
    return childId;
  });
}

/**
 * One tap from the patient page: the other hospital sent something that wasn't requested, so ask again for what we
 * actually need and send it right away. Reuses the signed form from the original request.
 */
export function autoRequestCorrect(requestId: string, actor: User): string {
  const { request } = load(requestId);
  const items = repo.itemsFor(requestId);
  const cov = coverage(items, repo.segmentsFor(requestId));
  if (cov.extras.length === 0) throw new Error("Everything on this request was something we asked for.");
  if (request.flagType) throw new Error("A follow-up has already been started for this request.");
  const needed = cov.gaps.length > 0 ? cov.gaps.map((g) => g.item) : items;
  const unwanted = [...new Set(cov.extras.map((s) => recordTypeLabel(s.recordType).toLowerCase()))].join(", ");
  const childId = flagRequest(
    requestId,
    { type: "incorrect", reason: "unrequested", itemIds: needed.map((i) => i.id), extraItems: [], note: `Received ${unwanted}, which wasn't requested` },
    actor,
  );
  dispatch(childId, actor, "initial");
  return childId;
}

/** Creates escalation events and notifications for requests that crossed a window. Safe to call often. */
export function syncEscalations() {
  const t = now();
  const windows = escalationSettings();
  const candidates = all<RecordRequest>("SELECT * FROM requests WHERE status IN ('sent', 'opened') AND escalatedAt IS NULL");
  for (const r of candidates) {
    const esc = escalationFor(r, t, windows);
    if (!esc) continue;
    const { patient, facility, contact } = load(r.id);
    update("requests", r.id, { escalatedAt: t });
    const msg =
      esc.kind === "not_opened"? `Not opened within ${esc.windowHours}h. Reminder suggested.`
        : `No records within ${esc.windowHours}h of being opened. Follow-up suggested.`;
    logEvent({ type: "escalated", requestId: r.id, patientId: patient.id, actor: { name: "Serona"}, at: t, message: msg });
    notifyUsers(clerksFor(r), {
      kind: "escalation",
      title: esc.kind === "not_opened"? `${facility.shortName} hasn't opened ${r.code}` : `Still waiting on ${facility.shortName}: ${r.code}`,
      body: `${patientShort(patient)}: ${esc.kind === "not_opened"? `no one has opened the request in ${esc.windowHours}h.` : `opened but nothing sent in ${esc.windowHours}h.`} Send a reminder to ${contact.name} or try another contact.`,
      href: `/requests/${r.id}`,
      requestId: r.id,
      patientId: patient.id,
      at: t,
    });
  }
}
