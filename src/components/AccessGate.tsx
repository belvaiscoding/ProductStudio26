import { Locked, type GateState } from "@/components/Locked";
import { now } from "@/lib/clock";
import { ago, isoDay } from "@/lib/format";
import * as repo from "@/lib/repo";
import { currentUser } from "@/lib/session";
import { patientName } from "@/lib/workflow";

/**
 * What anyone sees on a patient's page, a request or a review when they aren't on the care team:
 * the request-to-join screen, in whichever state they're in (not asked, waiting, or declined).
 */
export async function AccessGate({ patientId }: { patientId: string }) {
  const patient = repo.patientById(patientId)!;
  const user = await currentUser();
  const t = now();
  const last = repo.latestAccessRequest(user.id, patientId);
  const state: GateState =
    last?.status === "pending"
      ? { kind: "pending", when: ago(last.createdAt, t) }
      : last?.status === "denied"
        ? { kind: "denied", by: repo.userById(last.decidedById ?? "")?.name ?? "A teammate", when: ago(last.decidedAt ?? last.createdAt, t) }
        : { kind: "none" };
  return <Locked patientId={patientId} patientLabel={patientName(patient)} dobLabel={isoDay(patient.dob)} team={repo.careTeam(patientId)} state={state} />;
}
