import type { RecordRequest, RequestStatus } from "./types";

export type Tone = "slate" | "red" | "sky" | "violet" | "amber" | "emerald";

export const STATUS_META: Record<RequestStatus, { label: string; tone: Tone; hint: string }> = {
  draft: { label: "Ready to send", tone: "slate", hint: "Prepared but not sent yet" },
  send_failed: { label: "Send failed", tone: "red", hint: "Delivery did not go through" },
  sent: { label: "Sent", tone: "sky", hint: "Delivered, not opened yet" },
  opened: { label: "Opened by HSP2", tone: "violet", hint: "They've seen it and are gathering records" },
  records_sent: { label: "Records sent", tone: "amber", hint: "Arrived, waiting for label review" },
  filed: { label: "Filed", tone: "emerald", hint: "On the patient page" },
};

export const ACTIVE_STATUSES: RequestStatus[] = ["draft", "send_failed", "sent", "opened", "records_sent"];

/** Statuses where the ball is in the other hospital's court. */
export function isWaitingOnHsp2(status: RequestStatus) {
  return status === "sent" || status === "opened" || status === "send_failed";
}

export type Escalation =
  | { kind: "not_opened"; overdueBy: number; windowHours: number }
  | { kind: "no_response"; overdueBy: number; windowHours: number }
  | null;

export function escalationFor(
  r: Pick<RecordRequest, "status" | "nudgedAt" | "lastSentAt" | "openedAt">,
  now: number,
  windows: { openWindowHours: number; responseWindowHours: number },
): Escalation {
  if (r.status === "sent") {
    const base = r.nudgedAt ?? r.lastSentAt;
    if (!base) return null;
    const overdueBy = now - base - windows.openWindowHours * 3_600_000;
    return overdueBy > 0 ? { kind: "not_opened", overdueBy, windowHours: windows.openWindowHours } : null;
  }
  if (r.status === "opened") {
    const base = Math.max(r.openedAt ?? 0, r.nudgedAt ?? 0);
    if (!base) return null;
    const overdueBy = now - base - windows.responseWindowHours * 3_600_000;
    return overdueBy > 0 ? { kind: "no_response", overdueBy, windowHours: windows.responseWindowHours } : null;
  }
  return null;
}

/** What the dashboard should nudge the user to do next. */
export function nextAction(r: RecordRequest, escalation: Escalation): { label: string; urgent: boolean } | null {
  switch (r.status) {
    case "draft":
      return { label: "Send", urgent: true };
    case "send_failed":
      return { label: "Resend", urgent: true };
    case "records_sent":
      return { label: "Review & file", urgent: true };
    case "sent":
    case "opened":
      return escalation ? { label: "Send reminder", urgent: true } : null;
    default:
      return null;
  }
}
