import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { portalAccountById } from "./repo";
import type { PortalAccount } from "./types";

export const PORTAL_COOKIE = "serona_portal";
export const GUEST_COOKIE = "serona_portal_guest";

const secret = () => process.env.SERONA_SECRET ?? "serona-local-secret";
const sign = (value: string) => createHmac("sha256", secret()).update(value).digest("base64url");

export function signValue(value: string) {
  return `${value}.${sign(value)}`;
}

export function readSigned(raw: string | undefined): string | null {
  if (!raw) return null;
  const i = raw.lastIndexOf(".");
  if (i < 1) return null;
  const value = raw.slice(0, i);
  const a = Buffer.from(sign(value));
  const b = Buffer.from(raw.slice(i + 1));
  return a.length === b.length && timingSafeEqual(a, b) ? value : null;
}

/** The signed-in person from another hospital, if any. */
export async function currentPortalAccount(): Promise<PortalAccount | undefined> {
  const id = readSigned((await cookies()).get(PORTAL_COOKIE)?.value);
  return id ? portalAccountById(id) : undefined;
}

/** True when this browser chose to continue without an account for this specific link. */
export async function isGuestFor(token: string) {
  const tokens = readSigned((await cookies()).get(GUEST_COOKIE)?.value)?.split(",") ?? [];
  return tokens.includes(token);
}
