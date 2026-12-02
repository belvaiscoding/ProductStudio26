import { all, get } from "./db";
import type {
  AccessGrant,
  AccessRequest,
  AppNotification,
  AuditEvent,
  Contact,
  Facility,
  MockEmail,
  Patient,
  PortalAccount,
  RecordRequest,
  RequestItem,
  Segment,
  StoredDocument,
  User,
} from "./types";

export const portalAccountByEmail = (email: string) =>
  get<PortalAccount>("SELECT * FROM portalAccounts WHERE email = :email", { email: email.trim().toLowerCase() });
export const portalAccountById = (id: string) => get<PortalAccount>("SELECT * FROM portalAccounts WHERE id = :id", { id });

export const users = () => all<User>("SELECT * FROM users ORDER BY role, name");
export const userById = (id: string) => get<User>("SELECT * FROM users WHERE id = :id", { id });

export const homeFacility = () => get<Facility>("SELECT * FROM facilities WHERE isHome = 1")!;
export const directory = () => all<Facility>("SELECT * FROM facilities WHERE isHome = 0 ORDER BY name");
export const facilityById = (id: string) => get<Facility>("SELECT * FROM facilities WHERE id = :id", { id });
export const contactsFor = (facilityId: string) =>
  all<Contact>("SELECT * FROM contacts WHERE facilityId = :facilityId ORDER BY isPrimary DESC, name", { facilityId });
export const allContacts = () => all<Contact>("SELECT * FROM contacts ORDER BY isPrimary DESC, name");
export const contactById = (id: string) => get<Contact>("SELECT * FROM contacts WHERE id = :id", { id });

export const patients = () => all<Patient>("SELECT * FROM patients ORDER BY lastName");
export const patientById = (id: string) => get<Patient>("SELECT * FROM patients WHERE id = :id", { id });

export const requestById = (id: string) => get<RecordRequest>("SELECT * FROM requests WHERE id = :id", { id });
export const requestByToken = (token: string) => get<RecordRequest>("SELECT * FROM requests WHERE token = :token", { token });
export const requestsForPatient = (patientId: string) =>
  all<RecordRequest>("SELECT * FROM requests WHERE patientId = :patientId ORDER BY createdAt DESC", { patientId });
export const allRequests = () => all<RecordRequest>("SELECT * FROM requests ORDER BY createdAt DESC");
export const followUpsOf = (id: string) => all<RecordRequest>("SELECT * FROM requests WHERE parentId = :id ORDER BY createdAt", { id });

export const itemsFor = (requestId: string) =>
  all<RequestItem>("SELECT * FROM requestItems WHERE requestId = :requestId ORDER BY position", { requestId });

export const documentById = (id: string) => get<StoredDocument>("SELECT * FROM documents WHERE id = :id", { id });
export const receivedDocuments = (requestId: string) =>
  all<StoredDocument>("SELECT * FROM documents WHERE requestId = :requestId AND kind = 'received' ORDER BY uploadedAt, filename", { requestId });

export const segmentsFor = (requestId: string) =>
  all<Segment>(
    `SELECT s.* FROM segments s JOIN documents d ON d.id = s.documentId
     WHERE s.requestId = :requestId ORDER BY d.uploadedAt, d.filename, s.pageStart`,
    { requestId },
  );

export const eventsFor = (requestId: string) =>
  all<AuditEvent>("SELECT * FROM events WHERE requestId = :requestId ORDER BY at, rowid", { requestId });
export const patientEvents = (patientId: string) =>
  all<AuditEvent>("SELECT * FROM events WHERE patientId = :patientId ORDER BY at DESC, rowid DESC", { patientId });

export const emailsFor = (requestId: string) =>
  all<MockEmail>("SELECT * FROM emails WHERE requestId = :requestId ORDER BY at DESC", { requestId });
export const allEmails = () => all<MockEmail>("SELECT * FROM emails ORDER BY at DESC, rowid DESC");

export const notificationsFor = (userId: string, limit = 50) =>
  all<AppNotification>("SELECT * FROM notifications WHERE userId = :userId ORDER BY at DESC, rowid DESC LIMIT :limit", { userId, limit });
export const unreadCount = (userId: string) =>
  get<{ n: number }>("SELECT COUNT(*) AS n FROM notifications WHERE userId = :userId AND readAt IS NULL", { userId })!.n;

export const accessRequestById = (id: string) => get<AccessRequest>("SELECT * FROM accessRequests WHERE id = :id", { id });

/** The requester's most recent request for this patient (any status). */
export const latestAccessRequest = (userId: string, patientId: string) =>
  get<AccessRequest>("SELECT * FROM accessRequests WHERE requesterId = :userId AND patientId = :patientId ORDER BY createdAt DESC, rowid DESC LIMIT 1", { userId, patientId });

export const pendingAccessRequests = (patientId: string) =>
  all<AccessRequest>("SELECT * FROM accessRequests WHERE patientId = :patientId AND status = 'pending' ORDER BY createdAt", { patientId });

/** Pending requests on patients this user is on the care team for, so they can decide. */
export const pendingAccessRequestsFor = (userId: string) =>
  all<AccessRequest>(
    `SELECT ar.* FROM accessRequests ar JOIN accessGrants g ON g.patientId = ar.patientId AND g.userId = :userId
     WHERE ar.status = 'pending' ORDER BY ar.createdAt`,
    { userId },
  );

export const grantsFor = (patientId: string) =>
  all<AccessGrant>("SELECT * FROM accessGrants WHERE patientId = :patientId ORDER BY grantedAt", { patientId });

export function careTeam(patientId: string): User[] {
  return all<User>(
    `SELECT u.* FROM users u JOIN accessGrants g ON g.userId = u.id
     WHERE g.patientId = :patientId ORDER BY g.grantedAt`,
    { patientId },
  );
}

export function hasAccess(userId: string, patientId: string): boolean {
  return Boolean(get("SELECT 1 FROM accessGrants WHERE userId = :userId AND patientId = :patientId", { userId, patientId }));
}

export function accessiblePatientIds(userId: string): Set<string> {
  return new Set(all<{ patientId: string }>("SELECT patientId FROM accessGrants WHERE userId = :userId", { userId }).map((r) => r.patientId));
}
