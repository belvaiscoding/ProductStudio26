import { cookies } from "next/headers";

export const THEME_COOKIE = "serona_theme";
export type Theme = "day" | "night";

/** Server-side theme so the first paint matches the cookie (no flash). Falls back to day; the client can sync to prefers-color-scheme when unset. */
export async function currentTheme(): Promise<Theme> {
  const value = (await cookies()).get(THEME_COOKIE)?.value;
  return value === "night" ? "night" : "day";
}

export function themeColor(theme: Theme) {
  return theme === "night" ? "#111019" : "#5a3ea3";
}
