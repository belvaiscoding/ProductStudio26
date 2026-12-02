/**
 * Workflow checks for patient search, care-team access requests, and wrong-records flags.
 * Run with `npm test`. It runs inside .test-run/ so it never touches the real database in data/.
 */
import assert from "node:assert/strict";
import type { DatabaseSync } from "node:sqlite";
import { db } from "../src/lib/db";
import { flagReasonMeta, isQuarantined } from "../src/lib/flagReasons";
import * as repo from "../src/lib/repo";
import { searchPatients } from "../src/lib/search";
import { autoRequestCorrect, checkPortalLogin, createPortalAccount, decideAccess, flagRequest, grantAccess, requestAccess } from "../src/lib/workflow";
import type { User } from "../src/lib/types";

let passed = 0;
function check(name: string, fn: () => void) {
  try {
    fn();
    passed++;
    console.log(`  ok  ${name}`);
  } catch (err) {
    console.error(`FAIL  ${name}\n      ${(err as Error).message}`);
    process.exitCode = 1;
  }
}

db(); // seeds on first open
const u = (id: string) => repo.userById(id) as User;
const [dana, raman, marcus, jules, hart, sam] = ["u-dana", "u-raman", "u-marcus", "u-jules", "u-hart", "u-sam"].map(u);
const unreadKinds = (userId: string) => repo.notificationsFor(userId, 100).filter((n) => !n.readAt).map((n) => n.kind);

console.log("Search");
check("finds by last name, partial first name, and both together", () => {
  assert.equal(searchPatients("whitfield", hart.id).length, 1);
  assert.equal(searchPatients("elea", hart.id)[0].patient.id, "p-whitfield");
  assert.equal(searchPatients("eleanor whit", hart.id)[0].patient.id, "p-whitfield");
  assert.equal(searchPatients("Whitfield, Eleanor", hart.id)[0].patient.id, "p-whitfield");
});
check("finds by birth date however it is typed", () => {
  for (const q of ["1959-03-14", "03/14/1959", "3/14/1959", "03-14-1959", "3/14/59"]) {
    assert.equal(searchPatients(q, hart.id)[0]?.patient.id, "p-whitfield", q);
  }
});
check("finds by MRN with or without the prefix", () => {
  assert.equal(searchPatients("MR-204318", hart.id)[0].patient.id, "p-whitfield");
  assert.equal(searchPatients("204318", hart.id)[0].patient.id, "p-whitfield");
});
check("ignores accents and case", () => {
  assert.equal(searchPatients("LUCIA fernandez", hart.id)[0].patient.id, "p-fernandez");
});
check("no match returns nothing; empty query returns everyone with your patients first", () => {
  assert.equal(searchPatients("zzzz", hart.id).length, 0);
  const all = searchPatients("", hart.id);
  assert.equal(all.length, repo.patients().length);
  assert.equal(all[0].member, true, "member patients sort first");
  const firstOutsider = all.findIndex((h) => !h.member);
  assert.ok(all.slice(0, firstOutsider).some((h) => h.patient.id === "p-liu"), "Grace Liu is on Dr. Hart's list");
  assert.ok(all.slice(firstOutsider).every((h) => !h.member), "members come before everyone else");
  assert.equal(all.at(-1)!.member, false);
});

console.log("Care team access requests");
let hartRequest = "";
check("a non-member can ask to join; the whole team is notified and the attending is emailed", () => {
  assert.equal(repo.hasAccess(hart.id, "p-whitfield"), false);
  const before = repo.allEmails().length;
  const res = requestAccess("p-whitfield", hart, { reason: "Consult", note: "Surgical consult for SBO" });
  assert.ok(res.ok);
  hartRequest = res.ok ? res.id : "";
  for (const member of [dana, raman, marcus, jules]) assert.ok(unreadKinds(member.id).includes("access_request"), `${member.name} notified`);
  assert.ok(!unreadKinds(hart.id).includes("access_request"), "requester is not notified of their own request");
  assert.equal(repo.allEmails().length, before + 1);
  assert.equal(repo.allEmails()[0].toName, raman.name, "email goes to the attending");
  assert.ok(!repo.allEmails()[0].body.includes("Whitfield"), "emails carry initials only");
  assert.ok(repo.patientEvents("p-whitfield").some((e) => e.type === "access_requested"));
});
check("asking twice does not create a duplicate, and search shows it as pending", () => {
  const again = requestAccess("p-whitfield", hart, { reason: "Consult" });
  assert.ok(again.ok && again.id === hartRequest);
  assert.equal(repo.pendingAccessRequests("p-whitfield").length, 1);
  assert.equal(searchPatients("whitfield", hart.id)[0].pending, true);
});
check("the team sees it on their dashboard list; outsiders do not", () => {
  assert.equal(repo.pendingAccessRequestsFor(marcus.id).length, 1);
  assert.equal(repo.pendingAccessRequestsFor(sam.id).length, 0);
});
check("members cannot request, and a reason is required", () => {
  assert.equal(requestAccess("p-whitfield", raman, { reason: "Consult" }).ok, false);
  assert.equal(requestAccess("p-osei", sam, { reason: "  " }).ok, false);
});
check("someone not on the team cannot approve", () => {
  const res = decideAccess(hartRequest, "approve", sam);
  assert.equal(res.ok, false);
  assert.equal(repo.hasAccess(hart.id, "p-whitfield"), false);
});
check("approving adds them to the team and tells them", () => {
  assert.ok(decideAccess(hartRequest, "approve", raman).ok);
  assert.equal(repo.hasAccess(hart.id, "p-whitfield"), true);
  assert.equal(repo.accessRequestById(hartRequest)!.status, "approved");
  assert.equal(repo.accessRequestById(hartRequest)!.decidedById, raman.id);
  assert.ok(unreadKinds(hart.id).includes("access_granted"));
  assert.equal(repo.pendingAccessRequests("p-whitfield").length, 0);
});
let samRequest = "";
check("denying keeps them out, notifies them, and they can ask again", () => {
  const first = requestAccess("p-whitfield", sam, { reason: "Handling their records" });
  assert.ok(first.ok);
  assert.ok(decideAccess(first.ok ? first.id : "", "deny", marcus).ok);
  assert.equal(repo.hasAccess(sam.id, "p-whitfield"), false);
  assert.equal(repo.latestAccessRequest(sam.id, "p-whitfield")!.status, "denied");
  assert.ok(unreadKinds(sam.id).includes("access_denied"));
  const second = requestAccess("p-whitfield", sam, { reason: "Covering for a colleague" });
  assert.ok(second.ok && second.id !== (first.ok ? first.id : ""));
  samRequest = second.ok ? second.id : "";
});
check("sharing directly also closes the open request", () => {
  assert.equal(repo.accessRequestById(samRequest)!.status, "pending");
  grantAccess("p-whitfield", sam.id, jules);
  assert.equal(repo.accessRequestById(samRequest)!.status, "approved");
  assert.equal(repo.pendingAccessRequests("p-whitfield").length, 0);
});

console.log("Wrong or missing records");
check("every reason maps to a type, and only wrong-patient quarantines", () => {
  assert.equal(flagReasonMeta("wrong_patient")?.type, "incorrect");
  assert.equal(flagReasonMeta("missing_items")?.type, "need_more");
  assert.equal(isQuarantined({ flagReason: "wrong_patient" }), true);
  assert.equal(isQuarantined({ flagReason: "wrong_dates" }), false);
  assert.equal(isQuarantined({ flagReason: null }), false);
});
check("flagging wrong patient quarantines the set and prepares a full follow-up", () => {
  const filed = repo.requestsForPatient("p-liu").find((r) => r.status === "filed")!;
  const items = repo.itemsFor(filed.id);
  const childId = flagRequest(filed.id, { type: "incorrect", reason: "wrong_patient", itemIds: items.map((i) => i.id), extraItems: [], note: "Wrong patient" }, hart);
  const flagged = repo.requestById(filed.id)!;
  assert.equal(flagged.flagReason, "wrong_patient");
  assert.equal(flagged.flagType, "incorrect");
  assert.equal(isQuarantined(flagged), true);
  const child = repo.requestById(childId)!;
  assert.equal(child.parentId, filed.id);
  assert.equal(child.status, "draft", "follow-up waits for the unit clerk to send");
  assert.equal(repo.itemsFor(childId).length, items.length);
  assert.equal(child.umrfDocumentId, filed.umrfDocumentId, "reuses the signed UMRF");
  assert.ok(unreadKinds(dana.id).includes("followup"));
  const event = repo.patientEvents("p-liu").find((e) => e.type === "flagged")!;
  assert.match(event.message, /wrong patient/i);
  assert.match(event.message, /hidden from the chart/i);
});

console.log("Unrequested records");
check("auto-request asks again for what is missing and sends it right away", () => {
  const filed = repo.requestsForPatient("p-rahman").find((r) => r.status === "filed")!;
  assert.ok(filed, "seed has a filed request that includes something unrequested");
  const childId = autoRequestCorrect(filed.id, dana);
  const child = repo.requestById(childId)!;
  assert.equal(child.parentId, filed.id);
  assert.notEqual(child.status, "draft", "sent immediately, no clerk step");
  assert.deepEqual(repo.itemsFor(childId).map((i) => i.recordType), ["pathology_report"]);
  assert.equal(repo.requestById(filed.id)!.flagReason, "unrequested");
  assert.throws(() => autoRequestCorrect(filed.id, dana), /already been started/);
});
check("auto-request refuses when nothing extra was received", () => {
  const filed = repo.requestsForPatient("p-banks").find((r) => r.status === "records_sent");
  assert.ok(filed);
  assert.throws(() => autoRequestCorrect(filed!.id, dana));
});

console.log("Portal accounts");
check("accounts sign in with the right password only", () => {
  const id = createPortalAccount({ name: "Ana Ruiz", email: "Ana.Ruiz@northgate.org", organization: "Northgate", password: "correct horse" });
  assert.equal(checkPortalLogin("ana.ruiz@northgate.org", "correct horse"), id);
  assert.equal(checkPortalLogin("ana.ruiz@northgate.org", "wrong"), null);
  assert.throws(() => createPortalAccount({ name: "Ana", email: "ana.ruiz@northgate.org", password: "another one 1" }), /already an account/);
  assert.throws(() => createPortalAccount({ name: "Ana", email: "ana2@northgate.org", password: "short" }), /8 characters/);
});

console.log("Schema");
check("an older database without flagReason is upgraded on open", () => {
  const g = globalThis as { __seronaDb?: DatabaseSync };
  db().exec("ALTER TABLE requests DROP COLUMN flagReason");
  g.__seronaDb?.close();
  g.__seronaDb = undefined;
  const cols = (db().prepare("PRAGMA table_info(requests)").all() as { name: string }[]).map((c) => c.name);
  assert.ok(cols.includes("flagReason"));
  assert.ok(repo.requestById(repo.allRequests()[0].id));
});

console.log(`\n${passed} checks passed${process.exitCode ? ", with failures" : ""}`);
