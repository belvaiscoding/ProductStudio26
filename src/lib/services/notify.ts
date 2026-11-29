import { insert } from "../db";
import { newId } from "../ids";
import { now } from "../clock";
import type { NotificationKind } from "../types";

export interface NewNotification {
  kind: NotificationKind;
  title: string;
  body: string;
  href: string;
  requestId?: string;
  patientId?: string;
  at?: number;
  read?: boolean;
}

/** In-app notifications. Push or pager integrations would hang off this same call. */
export function notifyUsers(userIds: Iterable<string>, n: NewNotification) {
  const at = n.at ?? now();
  for (const userId of new Set(userIds)) {
    insert("notifications", {
      id: newId("nt"),
      userId,
      requestId: n.requestId ?? null,
      patientId: n.patientId ?? null,
      at,
      kind: n.kind,
      title: n.title,
      body: n.body,
      href: n.href,
      readAt: n.read ? at : null,
    });
  }
}
