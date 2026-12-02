import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";
import { seedDatabase } from "./seed";

export const DATA_DIR = process.env.SERONA_DATA_DIR ?? path.join(process.cwd(), "data");
export const UPLOAD_DIR = path.join(DATA_DIR, "uploads");
const DB_PATH = path.join(DATA_DIR, "serona.db");

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, role TEXT NOT NULL, title TEXT NOT NULL,
  unit TEXT NOT NULL, email TEXT NOT NULL, initials TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS facilities (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, shortName TEXT NOT NULL, city TEXT NOT NULL,
  state TEXT NOT NULL, kind TEXT NOT NULL, address TEXT NOT NULL, verifiedAt INTEGER NOT NULL,
  isHome INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS contacts (
  id TEXT PRIMARY KEY, facilityId TEXT NOT NULL REFERENCES facilities(id), name TEXT NOT NULL,
  title TEXT NOT NULL, department TEXT NOT NULL, email TEXT NOT NULL, phone TEXT NOT NULL,
  isPrimary INTEGER NOT NULL DEFAULT 0, verifiedAt INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS patients (
  id TEXT PRIMARY KEY, mrn TEXT NOT NULL, firstName TEXT NOT NULL, lastName TEXT NOT NULL,
  dob TEXT NOT NULL, sex TEXT NOT NULL, room TEXT NOT NULL, unit TEXT NOT NULL,
  admittedAt INTEGER NOT NULL, reason TEXT NOT NULL, attendingId TEXT NOT NULL, historyNote TEXT
);
CREATE TABLE IF NOT EXISTS requests (
  id TEXT PRIMARY KEY, code TEXT NOT NULL UNIQUE, patientId TEXT NOT NULL REFERENCES patients(id),
  facilityId TEXT NOT NULL REFERENCES facilities(id), contactId TEXT NOT NULL REFERENCES contacts(id),
  status TEXT NOT NULL, createdById TEXT NOT NULL, orderingDoctorId TEXT NOT NULL, nurseId TEXT,
  orderNote TEXT, createdAt INTEGER NOT NULL, sentAt INTEGER, lastSentAt INTEGER, openedAt INTEGER,
  recordsSentAt INTEGER, filedAt INTEGER, nudgedAt INTEGER, escalatedAt INTEGER,
  attempts INTEGER NOT NULL DEFAULT 0, token TEXT NOT NULL UNIQUE, parentId TEXT,
  flagType TEXT, flagReason TEXT, flagNote TEXT, flaggedById TEXT, flaggedAt INTEGER,
  hsp2Note TEXT, hsp2SenderName TEXT, umrfDocumentId TEXT, failureReason TEXT
);
CREATE TABLE IF NOT EXISTS requestItems (
  id TEXT PRIMARY KEY, requestId TEXT NOT NULL REFERENCES requests(id), recordType TEXT NOT NULL,
  dateFrom TEXT NOT NULL, dateTo TEXT NOT NULL, note TEXT, position INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS documents (
  id TEXT PRIMARY KEY, requestId TEXT NOT NULL, patientId TEXT NOT NULL, kind TEXT NOT NULL,
  filename TEXT NOT NULL, mimeType TEXT NOT NULL, size INTEGER NOT NULL, storedName TEXT NOT NULL,
  pageCount INTEGER NOT NULL, source TEXT NOT NULL, uploadedAt INTEGER NOT NULL, uploadedBy TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS segments (
  id TEXT PRIMARY KEY, documentId TEXT NOT NULL REFERENCES documents(id), requestId TEXT NOT NULL,
  patientId TEXT NOT NULL, pageStart INTEGER NOT NULL, pageEnd INTEGER NOT NULL,
  suggestedType TEXT NOT NULL, confidence REAL NOT NULL, suggestedDate TEXT, rationale TEXT,
  recordType TEXT NOT NULL, documentDate TEXT, status TEXT NOT NULL, requestItemId TEXT,
  reviewedById TEXT, reviewedAt INTEGER
);
CREATE TABLE IF NOT EXISTS events (
  id TEXT PRIMARY KEY, requestId TEXT, patientId TEXT, at INTEGER NOT NULL, type TEXT NOT NULL,
  actorName TEXT NOT NULL, actorId TEXT, message TEXT NOT NULL, detail TEXT
);
CREATE TABLE IF NOT EXISTS notifications (
  id TEXT PRIMARY KEY, userId TEXT NOT NULL, requestId TEXT, patientId TEXT, at INTEGER NOT NULL,
  kind TEXT NOT NULL, title TEXT NOT NULL, body TEXT NOT NULL, href TEXT NOT NULL, readAt INTEGER
);
CREATE TABLE IF NOT EXISTS emails (
  id TEXT PRIMARY KEY, at INTEGER NOT NULL, side TEXT NOT NULL, toName TEXT NOT NULL,
  toEmail TEXT NOT NULL, fromName TEXT NOT NULL, subject TEXT NOT NULL, body TEXT NOT NULL,
  ctaLabel TEXT, ctaHref TEXT, requestId TEXT
);
CREATE TABLE IF NOT EXISTS accessGrants (
  id TEXT PRIMARY KEY, patientId TEXT NOT NULL, userId TEXT NOT NULL, grantedById TEXT,
  grantedAt INTEGER NOT NULL, note TEXT, UNIQUE (patientId, userId)
);
CREATE TABLE IF NOT EXISTS accessRequests (
  id TEXT PRIMARY KEY, patientId TEXT NOT NULL REFERENCES patients(id), requesterId TEXT NOT NULL REFERENCES users(id),
  reason TEXT NOT NULL, note TEXT, status TEXT NOT NULL DEFAULT 'pending', createdAt INTEGER NOT NULL,
  decidedById TEXT, decidedAt INTEGER
);
CREATE TABLE IF NOT EXISTS portalAccounts (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE, organization TEXT,
  passwordHash TEXT NOT NULL, createdAt INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
`;

/** Columns added after the first release. Older databases get them on next open. */
function migrate(conn: DatabaseSync) {
  const requestCols = conn.prepare("PRAGMA table_info(requests)").all() as { name: string }[];
  if (!requestCols.some((c) => c.name === "flagReason")) conn.exec("ALTER TABLE requests ADD COLUMN flagReason TEXT");
}

const g = globalThis as unknown as { __seronaDb?: DatabaseSync };

export function db(): DatabaseSync {
  if (g.__seronaDb) return g.__seronaDb;
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  const conn = new DatabaseSync(DB_PATH);
  conn.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;");
  conn.exec(SCHEMA);
  migrate(conn);
  g.__seronaDb = conn;
  const { n } = conn.prepare("SELECT COUNT(*) AS n FROM users").get() as { n: number };
  if (n === 0) {
    conn.exec("BEGIN");
    try {
      seedDatabase();
      conn.exec("COMMIT");
    } catch (err) {
      conn.exec("ROLLBACK");
      throw err;
    }
  }
  return conn;
}

/** Wipes the database and uploads, then reseeds relative to the real clock. */
export function resetDatabase() {
  g.__seronaDb?.close();
  g.__seronaDb = undefined;
  for (const suffix of ["", "-wal", "-shm"]) fs.rmSync(DB_PATH + suffix, { force: true });
  fs.rmSync(UPLOAD_DIR, { recursive: true, force: true });
  db();
}

type Value = SQLInputValue | boolean | undefined;
export type Params = Record<string, Value>;

function normalize(params: Params = {}): Record<string, SQLInputValue> {
  const out: Record<string, SQLInputValue> = {};
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined) out[key] = null;
    else if (typeof value === "boolean") out[key] = value ? 1 : 0;
    else out[key] = value;
  }
  return out;
}

// node:sqlite rows have a null prototype, which React refuses to pass to client components.
export function all<T>(sql: string, params?: Params): T[] {
  return db().prepare(sql).all(normalize(params)).map((row) => ({ ...row })) as T[];
}

export function get<T>(sql: string, params?: Params): T | undefined {
  const row = db().prepare(sql).get(normalize(params));
  return (row ? { ...row } : undefined) as T | undefined;
}

export function run(sql: string, params?: Params) {
  return db().prepare(sql).run(normalize(params));
}

export function insert(table: string, row: Params) {
  const keys = Object.keys(row);
  const sql = `INSERT INTO ${table} (${keys.join(", ")}) VALUES (${keys.map((k) => `:${k}`).join(", ")})`;
  run(sql, row);
}

export function update(table: string, id: string, patch: Params) {
  const keys = Object.keys(patch);
  if (keys.length === 0) return;
  const sql = `UPDATE ${table} SET ${keys.map((k) => `${k} = :${k}`).join(", ")} WHERE id = :__id`;
  run(sql, { ...patch, __id: id });
}

export function transaction<T>(fn: () => T): T {
  const conn = db();
  if (conn.isTransaction) return fn();
  conn.exec("BEGIN");
  try {
    const result = fn();
    conn.exec("COMMIT");
    return result;
  } catch (err) {
    conn.exec("ROLLBACK");
    throw err;
  }
}

export function getSetting(key: string, fallback: string): string {
  return get<{ value: string }>("SELECT value FROM settings WHERE key = :key", { key })?.value ?? fallback;
}

export function setSetting(key: string, value: string) {
  run(
 "INSERT INTO settings (key, value) VALUES (:key, :value) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
    { key, value },
  );
}
