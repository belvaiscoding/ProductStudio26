import { insert } from "../db";
import { newId } from "../ids";
import { now } from "../clock";

export interface OutgoingEmail {
  side: "hsp1" | "hsp2";
  toName: string;
  toEmail: string;
  subject: string;
  body: string;
  ctaLabel?: string;
  ctaHref?: string;
  requestId?: string;
  at?: number;
}

/**
 * Mock email transport: every message lands in the demo inbox instead of leaving the machine.
 * A real provider (SES, Postmark, Direct messaging) would implement the same function.
 */
export function sendEmail(email: OutgoingEmail) {
  insert("emails", {
    id: newId("em"),
    at: email.at ?? now(),
    side: email.side,
    toName: email.toName,
    toEmail: email.toEmail,
    fromName: "Serona Secure Records",
    subject: email.subject,
    body: email.body,
    ctaLabel: email.ctaLabel ?? null,
    ctaHref: email.ctaHref ?? null,
    requestId: email.requestId ?? null,
  });
}
