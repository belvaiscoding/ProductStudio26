import { getSetting, setSetting } from "./db";

export const HOUR = 3_600_000;
export const MINUTE = 60_000;

/** Demo time: the real clock plus whatever the demo controls have fast-forwarded. */
export function clockOffset(): number {
  return Number(getSetting("clockOffsetMs", "0"));
}

export function now(): number {
  return Date.now() + clockOffset();
}

export function advanceClock(hours: number) {
  setSetting("clockOffsetMs", String(clockOffset() + hours * HOUR));
}

export function resetClock() {
  setSetting("clockOffsetMs", "0");
}

export interface EscalationSettings {
  openWindowHours: number;
  responseWindowHours: number;
}

export function escalationSettings(): EscalationSettings {
  return {
    openWindowHours: Number(getSetting("openWindowHours", "4")),
    responseWindowHours: Number(getSetting("responseWindowHours", "24")),
  };
}
