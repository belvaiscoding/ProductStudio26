"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { resetDatabase, run, setSetting } from "@/lib/db";
import { advanceClock, now, resetClock } from "@/lib/clock";
import * as repo from "@/lib/repo";
import { currentUser, USER_COOKIE } from "@/lib/session";
import { GUEST_COOKIE, PORTAL_COOKIE, readSigned, signValue } from "@/lib/portalSession";
import { THEME_COOKIE, type Theme } from "@/lib/theme";
import { sampleRecordFiles, sampleUmrf } from "@/lib/samples";
import { guessMime } from "@/lib/services/storage";
import {
  autoRequestCorrect,
  createPortalAccount,
  checkPortalLogin,
  createRequest,
  fileRecords,
  flagRequest,
  decideAccess,
  grantAccess,
  markOpened,
  requestAccess,
  resend,
  sendDraft,
  simulateFailure,
  submitRecords,
  type FlagInput,
  type IncomingFile,
  type LabelDecision,
} from "@/lib/workflow";
import type { DocumentSource, FlagReason, FlagType } from "@/lib/types";

const refresh = () => revalidatePath("/", "layout");

export async function switchUser(userId: string) {
  if (!repo.userById(userId)) return;
  (await cookies()).set(USER_COOKIE, userId, { path: "/", sameSite: "lax" });
  refresh();
}

/** Landing-page “sign in”: pick a demo role and land on the requests dashboard. */
export async function enterAsUser(userId: string) {
  if (!repo.userById(userId)) return;
  (await cookies()).set(USER_COOKIE, userId, { path: "/", sameSite: "lax" });
  redirect("/requests");
}

/** Day / Night shift. Stored in a cookie so the server can paint the right theme without a flash. */
export async function setTheme(theme: Theme) {
  if (theme !== "day" && theme !== "night") return;
  (await cookies()).set(THEME_COOKIE, theme, { path: "/", sameSite: "lax", maxAge: 60 * 60 * 24 * 365 });
  refresh();
}

async function readFile(file: File) {
  return { bytes: new Uint8Array(await file.arrayBuffer()), filename: file.name, mimeType: file.type || guessMime(file.name) };
}

export type ActionResult = { ok: true; id?: string } | { ok: false; error: string };

export async function createRequestAction(form: FormData): Promise<ActionResult> {
  const user = await currentUser();
  const patientId = String(form.get("patientId") ?? "");
  const facilityId = String(form.get("facilityId") ?? "");
  const contactId = String(form.get("contactId") ?? "");
  const orderingDoctorId = String(form.get("orderingDoctorId") ?? "");
  const nurseId = String(form.get("nurseId") ?? "") || null;
  const orderNote = String(form.get("orderNote") ?? "").trim() || null;
  const items = JSON.parse(String(form.get("items") ?? "[]")) as { recordType: string; dateFrom: string; dateTo: string; note?: string }[];
  const umrfFile = form.get("umrf");
  const umrfSource = (String(form.get("umrfSource") ?? "upload") as DocumentSource) || "upload";
  const useSample = form.get("useSampleUmrf") === "1";

  if (!repo.patientById(patientId)) return { ok: false, error: "Choose a patient." };
  if (items.length === 0) return { ok: false, error: "Add at least one record from the doctor's order." };
  if (items.some((i) => !i.recordType || !i.dateFrom || !i.dateTo || i.dateFrom > i.dateTo)) return { ok: false, error: "Each record needs a type and a valid time frame." };
  const contact = repo.contactById(contactId);
  if (!repo.facilityById(facilityId) || !contact || contact.facilityId !== facilityId) return { ok: false, error: "Pick a verified facility and contact." };
  if (!repo.userById(orderingDoctorId)) return { ok: false, error: "Choose the ordering doctor." };

  let umrf;
  if (useSample) {
    umrf = {
      ...sampleUmrf({
        patient: repo.patientById(patientId)!,
        home: repo.homeFacility(),
        releaseFrom: repo.facilityById(facilityId)!,
        items,
        orderingDoctor: repo.userById(orderingDoctorId)!.name,
        witness: nurseId ? repo.userById(nurseId)!.name : user.name,
        signedOn: now(),
      }),
      source: "sample" as const,
    };
  } else if (umrfFile instanceof File && umrfFile.size > 0) {
    umrf = { ...(await readFile(umrfFile)), source: umrfSource };
  } else {
    return { ok: false, error: "Upload the signed UMRF (photo or PDF)." };
  }

  const id = createRequest({ patientId, facilityId, contactId, orderingDoctorId, nurseId, orderNote, items, umrf }, user, { send: true });
  refresh();
  return { ok: true, id };
}

export async function sendDraftAction(requestId: string) {
  sendDraft(requestId, await currentUser());
  refresh();
}

export async function resendAction(requestId: string, contactId: string, reminder: boolean) {
  resend(requestId, await currentUser(), { contactId, reminder });
  refresh();
}

export async function fileRecordsAction(requestId: string, decisions: LabelDecision[]) {
  const user = await currentUser();
  fileRecords(requestId, decisions, user);
  refresh();
  const request = repo.requestById(requestId)!;
  redirect(`/patients/${request.patientId}?filed=${request.code}#${request.code}`);
}

export async function flagAction(requestId: string, input: { type: FlagType; reason?: FlagReason; itemIds: string[]; extraItems: FlagInput["extraItems"]; note: string }): Promise<ActionResult> {
  const user = await currentUser();
  if (user.role === "uc") return { ok: false, error: "Only clinicians can flag records." };
  try {
    const id = flagRequest(requestId, input, user);
    refresh();
    return { ok: true, id };
  } catch (err) {
    return { ok: false, error: (err as Error).message };
  }
}

/** Patient page: ask the other hospital again for what's actually needed, and send it immediately. */
export async function autoRequestCorrectAction(requestId: string) {
  const user = await currentUser();
  const request = repo.requestById(requestId);
  if (!request || !repo.hasAccess(user.id, request.patientId)) return;
  const childId = autoRequestCorrect(requestId, user);
  refresh();
  redirect(`/requests/${childId}`);
}

export async function grantAccessAction(patientId: string, userId: string, note: string) {
  const user = await currentUser();
  if (!repo.hasAccess(user.id, patientId)) return;
  grantAccess(patientId, userId, user, { note: note.trim() || undefined });
  refresh();
}

/** Not on the care team yet: ask to join. The team is notified and anyone on it can approve. */
export async function requestAccessAction(patientId: string, reason: string, note: string): Promise<ActionResult> {
  const result = requestAccess(patientId, await currentUser(), { reason, note });
  refresh();
  return result.ok ? { ok: true, id: result.id } : result;
}

export async function decideAccessAction(requestId: string, decision: "approve" | "deny"): Promise<ActionResult> {
  const result = decideAccess(requestId, decision, await currentUser());
  refresh();
  return result.ok ? { ok: true, id: result.id } : result;
}

export async function markNotificationsRead(ids?: string[]) {
  const user = await currentUser();
  if (ids?.length) {
    for (const id of ids) run("UPDATE notifications SET readAt = :t WHERE id = :id AND userId = :u", { t: now(), id, u: user.id });
  } else {
    run("UPDATE notifications SET readAt = :t WHERE userId = :u AND readAt IS NULL", { t: now(), u: user.id });
  }
  refresh();
}

/* ---------- Secure link for other hospitals ---------- */

const WEEK = 60 * 60 * 24 * 7;
const TWO_WEEKS = WEEK * 2;

export async function portalSignInAction(token: string, form: FormData): Promise<ActionResult> {
  if (!repo.requestByToken(token)) return { ok: false, error: "This link is no longer valid." };
  const id = checkPortalLogin(String(form.get("email") ?? ""), String(form.get("password") ?? ""));
  if (!id) return { ok: false, error: "That email and password don't match." };
  (await cookies()).set(PORTAL_COOKIE, signValue(id), { path: "/", sameSite: "lax", httpOnly: true, maxAge: TWO_WEEKS });
  refresh();
  return { ok: true };
}

export async function portalCreateAccountAction(token: string, form: FormData): Promise<ActionResult> {
  if (!repo.requestByToken(token)) return { ok: false, error: "This link is no longer valid." };
  try {
    const id = createPortalAccount({
      name: String(form.get("name") ?? ""),
      email: String(form.get("email") ?? ""),
      organization: String(form.get("organization") ?? ""),
      password: String(form.get("password") ?? ""),
    });
    (await cookies()).set(PORTAL_COOKIE, signValue(id), { path: "/", sameSite: "lax", httpOnly: true, maxAge: TWO_WEEKS });
  } catch (err) {
    return { ok: false, error: (err as Error).message };
  }
  refresh();
  return { ok: true };
}

/** Skips the account for this one link. Remembered in a signed cookie so a page refresh doesn't ask again. */
export async function portalGuestAction(token: string) {
  if (!repo.requestByToken(token)) return;
  const jar = await cookies();
  const tokens = (readSigned(jar.get(GUEST_COOKIE)?.value)?.split(",") ?? []).filter(Boolean).slice(-9);
  jar.set(GUEST_COOKIE, signValue([...new Set([...tokens, token])].join(",")), { path: "/", sameSite: "lax", httpOnly: true, maxAge: WEEK });
  refresh();
}

export async function portalSignOutAction() {
  (await cookies()).delete(PORTAL_COOKIE);
  refresh();
}

export async function openLinkAction(token: string) {
  if (markOpened(token)) refresh();
}

export async function submitRecordsAction(token: string, form: FormData): Promise<ActionResult> {
  const sender = String(form.get("senderName") ?? "").trim();
  const note = String(form.get("note") ?? "").trim();
  const files = form.getAll("files").filter((f): f is File => f instanceof File && f.size > 0);
  const request = repo.requestByToken(token);
  if (!request) return { ok: false, error: "This link is no longer valid." };
  if (!sender) return { ok: false, error: "Add your name so the requesting team knows who sent these." };

  const incoming: IncomingFile[] = await Promise.all(files.map(async (f) => ({ ...(await readFile(f)), source: "hsp2" as const })));
  if (incoming.length === 0) return { ok: false, error: "Attach at least one PDF or image." };

  try {
    await submitRecords(token, incoming, { name: sender, note });
  } catch (err) {
    return { ok: false, error: (err as Error).message };
  }
  refresh();
  return { ok: true };
}

/* ---------- Internal test tools (only when SERONA_DEMO_TOOLS=1) ---------- */

function assertTestTools() {
  if (process.env.SERONA_DEMO_TOOLS !== "1") throw new Error("Not available");
}

export async function demoFastForward(hours: number) {
  assertTestTools();
  advanceClock(hours);
  refresh();
}

export async function demoResetClock() {
  assertTestTools();
  resetClock();
  refresh();
}

export async function demoSetWindows(openWindowHours: number, responseWindowHours: number) {
  assertTestTools();
  setSetting("openWindowHours", String(openWindowHours));
  setSetting("responseWindowHours", String(responseWindowHours));
  run("UPDATE requests SET escalatedAt = NULL WHERE status IN ('sent', 'opened')");
  refresh();
}

export async function demoArmFailure(armed: boolean) {
  assertTestTools();
  setSetting("failNextSend", armed ? "1" : "0");
  refresh();
}

export async function demoSimulateOpen(requestId: string) {
  assertTestTools();
  const r = repo.requestById(requestId);
  if (r) markOpened(r.token);
  refresh();
}

export async function demoSimulateFailure(requestId: string) {
  assertTestTools();
  simulateFailure(requestId);
  refresh();
}

export async function demoSimulateRecords(requestId: string, layout: "compiled" | "electronic") {
  assertTestTools();
  const r = repo.requestById(requestId);
  if (!r || !["sent", "opened", "send_failed"].includes(r.status)) return;
  const items = repo.itemsFor(r.id);
  const contact = repo.contactById(r.contactId)!;
  const files = sampleRecordFiles(r, repo.patientById(r.patientId)!, repo.facilityById(r.facilityId)!, items, layout, now());
  await submitRecords(r.token, files.map((f) => ({ ...f, source: "hsp2" as const })), { name: contact.name, note: "" });
  refresh();
}

export async function demoReset() {
  assertTestTools();
  resetDatabase();
  refresh();
  redirect("/requests");
}
