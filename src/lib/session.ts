import { cookies } from "next/headers";
import { userById } from "./repo";
import type { User } from "./types";

export const USER_COOKIE = "serona_user";
const DEFAULT_USER = "u-dana";

/**
 * Staff sign-in: the account picker stores a user id in a cookie.
 * Real authentication (SSO/SAML via the hospital IdP) would replace only this function.
 */
export async function currentUser(): Promise<User> {
  const id = (await cookies()).get(USER_COOKIE)?.value ?? DEFAULT_USER;
  return userById(id) ?? userById(DEFAULT_USER)!;
}
