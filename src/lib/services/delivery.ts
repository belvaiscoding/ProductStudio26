import { getSetting, setSetting } from "../db";
import type { Contact } from "../types";

export type DeliveryResult = { ok: true } | { ok: false; reason: string };

/**
 * Mock secure-link delivery to an HSP2 contact. Always succeeds unless the demo controls
 * armed a failure for the next send.
 */
export function deliverSecureLink(contact: Contact): DeliveryResult {
  if (getSetting("failNextSend", "0") === "1") {
    setSetting("failNextSend", "0");
    return { ok: false, reason: `Delivery to ${contact.email} bounced: the recipient mail server did not respond after 3 attempts.` };
  }
  return { ok: true };
}
