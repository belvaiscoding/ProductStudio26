"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { resetDatabase, run, setSetting } from "@/lib/db";
import { advanceClock, now, resetClock } from "@/lib/clock";
import * as repo from "@/lib/repo";
import { currentUser, USER_COOKIE } from "@/lib/session";
import { THEME_COOKIE, type Theme } from "@/lib/theme";
import { sampleRecordFiles, sampleUmrf } from "@/lib/samples";
import { guessMime } from "@/lib/services/storage";
import {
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

/* ---------- HSP2 secure link (no account) ---------- */

export async function openLinkAction(token: string) {
  if (markOpened(token)) refresh();
}

export async function submitRecordsAction(token: string, form: FormData): Promise<ActionResult> {
  const sender = String(form.get("senderName") ?? "").trim();
  const note = String(form.get("note") ?? "").trim();
  const files = form.getAll("files").filter((f): f is File => f instanceof File && f.size > 0);
  const sample = String(form.get("sample") ?? "");
  const request = repo.requestByToken(token);
  if (!request) return { ok: false, error: "This link is no longer valid." };
  if (!sender) return { ok: false, error: "Add your name so the requesting team knows who sent these." };

  const incoming: IncomingFile[] = await Promise.all(files.map(async (f) => ({ ...(await readFile(f)), source: "hsp2" as const })));
  if (sample === "compiled" || sample === "electronic") {
    const includeIds = JSON.parse(String(form.get("sampleItems") ?? "[]")) as string[];
    const items = repo.itemsFor(request.id).filter((i) => includeIds.includes(i.id));
    incoming.push(
      ...sampleRecordFiles(request, repo.patientById(request.patientId)!, repo.facilityById(request.facilityId)!, items, sample, now()).map((f) => ({ ...f, source: "hsp2" as const })),
    );
  }
  if (incoming.length === 0) return { ok: false, error: "Attach at least one PDF or image." };

  try {
    await submitRecords(token, incoming, { name: sender, note });
  } catch (err) {
    return { ok: false, error: (err as Error).message };
  }
  refresh();
  return { ok: true };
}

/* ---------- Demo controls ---------- */

export async function demoFastForward(hours: number) {
  advanceClock(hours);
  refresh();
}

export async function demoResetClock() {
  resetClock();
  refresh();
}

export async function demoSetWindows(openWindowHours: number, responseWindowHours: number) {
  setSetting("openWindowHours", String(openWindowHours));
  setSetting("responseWindowHours", String(responseWindowHours));
  run("UPDATE requests SET escalatedAt = NULL WHERE status IN ('sent', 'opened')");
  refresh();
}

export async function demoArmFailure(armed: boolean) {
  setSetting("failNextSend", armed ? "1" : "0");
  refresh();
}

export async function demoSimulateOpen(requestId: string) {
  const r = repo.requestById(requestId);
  if (r) markOpened(r.token);
  refresh();
}

export async function demoSimulateFailure(requestId: string) {
  simulateFailure(requestId);
  refresh();
}

export async function demoSimulateRecords(requestId: string, layout: "compiled" | "electronic") {
  const r = repo.requestById(requestId);
  if (!r || !["sent", "opened", "send_failed"].includes(r.status)) return;
  const items = repo.itemsFor(r.id);
  const contact = repo.contactById(r.contactId)!;
  const files = sampleRecordFiles(r, repo.patientById(r.patientId)!, repo.facilityById(r.facilityId)!, items, layout, now());
  await submitRecords(r.token, files.map((f) => ({ ...f, source: "hsp2" as const })), { name: contact.name, note: "" });
  refresh();
}

export async function demoReset() {
  resetDatabase();
  refresh();
  redirect("/requests");
}
