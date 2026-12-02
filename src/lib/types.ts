export type Role = "uc" | "nurse" | "doctor";

export type RequestStatus =
  | "draft" | "send_failed" | "sent" | "opened" | "records_sent" | "filed";

export type FlagType = "incorrect" | "need_more";

/** Why a nurse or doctor flagged a received set. `wrong_patient` quarantines the documents. */
export type FlagReason = "wrong_patient" | "wrong_dates" | "missing_pages" | "unreadable" | "missing_items" | "unrequested" | "other";

export interface User {
  id: string;
  name: string;
  role: Role;
  title: string;
  unit: string;
  email: string;
  initials: string;
}

export interface Facility {
  id: string;
  name: string;
  shortName: string;
  city: string;
  state: string;
  kind: string;
  address: string;
  verifiedAt: number;
  isHome: number;
}

export interface Contact {
  id: string;
  facilityId: string;
  name: string;
  title: string;
  department: string;
  email: string;
  phone: string;
  isPrimary: number;
  verifiedAt: number;
}

export interface Patient {
  id: string;
  mrn: string;
  firstName: string;
  lastName: string;
  dob: string;
  sex: string;
  room: string;
  unit: string;
  admittedAt: number;
  reason: string;
  attendingId: string;
  historyNote: string | null;
}

export interface RecordRequest {
  id: string;
  code: string;
  patientId: string;
  facilityId: string;
  contactId: string;
  status: RequestStatus;
  createdById: string;
  orderingDoctorId: string;
  nurseId: string | null;
  orderNote: string | null;
  createdAt: number;
  sentAt: number | null;
  lastSentAt: number | null;
  openedAt: number | null;
  recordsSentAt: number | null;
  filedAt: number | null;
  nudgedAt: number | null;
  escalatedAt: number | null;
  attempts: number;
  token: string;
  parentId: string | null;
  flagType: FlagType | null;
  flagReason: FlagReason | null;
  flagNote: string | null;
  flaggedById: string | null;
  flaggedAt: number | null;
  hsp2Note: string | null;
  hsp2SenderName: string | null;
  umrfDocumentId: string | null;
  failureReason: string | null;
}

export interface RequestItem {
  id: string;
  requestId: string;
  recordType: string;
  dateFrom: string;
  dateTo: string;
  note: string | null;
  position: number;
}

export type DocumentKind = "umrf" | "received";
export type DocumentSource = "upload" | "camera" | "sample" | "hsp2";

export interface StoredDocument {
  id: string;
  requestId: string;
  patientId: string;
  kind: DocumentKind;
  filename: string;
  mimeType: string;
  size: number;
  storedName: string;
  pageCount: number;
  source: DocumentSource;
  uploadedAt: number;
  uploadedBy: string;
}

export type SegmentStatus = "pending" | "filed";

export interface Segment {
  id: string;
  documentId: string;
  requestId: string;
  patientId: string;
  pageStart: number;
  pageEnd: number;
  suggestedType: string;
  confidence: number;
  suggestedDate: string | null;
  rationale: string | null;
  recordType: string;
  documentDate: string | null;
  status: SegmentStatus;
  requestItemId: string | null;
  reviewedById: string | null;
  reviewedAt: number | null;
}

export type EventType =
  | "created" | "sent" | "send_failed" | "resent" | "reminder" | "opened" | "records_sent" | "filed" | "flagged" | "followup_created" | "access_granted" | "access_requested" | "access_denied" | "escalated";

export interface AuditEvent {
  id: string;
  requestId: string | null;
  patientId: string | null;
  at: number;
  type: EventType;
  actorName: string;
  actorId: string | null;
  message: string;
  detail: string | null;
}

export type NotificationKind =
  | "records_arrived" | "filed" | "opened" | "send_failed" | "escalation" | "followup" | "access_granted" | "access_request" | "access_denied";

export interface AppNotification {
  id: string;
  userId: string;
  requestId: string | null;
  patientId: string | null;
  at: number;
  kind: NotificationKind;
  title: string;
  body: string;
  href: string;
  readAt: number | null;
}

export interface MockEmail {
  id: string;
  at: number;
  side: "hsp1" | "hsp2";
  toName: string;
  toEmail: string;
  fromName: string;
  subject: string;
  body: string;
  ctaLabel: string | null;
  ctaHref: string | null;
  requestId: string | null;
}

export type AccessRequestStatus = "pending" | "approved" | "denied";

/** A nurse, doctor or clerk asking to be added to a patient's care team. Anyone already on the team can decide. */
export interface AccessRequest {
  id: string;
  patientId: string;
  requesterId: string;
  reason: string;
  note: string | null;
  status: AccessRequestStatus;
  createdAt: number;
  decidedById: string | null;
  decidedAt: number | null;
}

export interface AccessGrant {
  id: string;
  patientId: string;
  userId: string;
  grantedById: string | null;
  grantedAt: number;
  note: string | null;
}

/** A person at another hospital who signed up to answer requests through the secure portal. */
export interface PortalAccount {
  id: string;
  name: string;
  email: string;
  organization: string | null;
  passwordHash: string;
  createdAt: number;
}
