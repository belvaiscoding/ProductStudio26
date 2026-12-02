import type { FlagReason, FlagType } from "./types";

export interface FlagReasonMeta {
  id: FlagReason;
  label: string;
  hint: string;
  type: FlagType;
  /** Which items to pre-select for the follow-up: everything, or only what never arrived. */
  scope: "all" | "gaps";
  /** Wrong-patient records are hidden from the chart until corrected ones arrive. */
  quarantine?: boolean;
}

/** The one-tap reasons in the flag dialog. Picking one sets the type and pre-selects what to ask for again. */
export const FLAG_REASONS: FlagReasonMeta[] = [
  { id: "wrong_patient", label: "Wrong patient", hint: "Pages belong to someone else", type: "incorrect", scope: "all", quarantine: true },
  { id: "wrong_dates", label: "Wrong dates or visit", hint: "Not the stay or time frame we asked for", type: "incorrect", scope: "all"},
  { id: "missing_pages", label: "Missing pages", hint: "Cut off or incomplete", type: "need_more", scope: "all"},
  { id: "unreadable", label: "Unreadable scan", hint: "Too blurry or dark to use", type: "incorrect", scope: "all"},
  { id: "missing_items", label: "Something we asked for is missing", hint: "A requested record never came", type: "need_more", scope: "gaps"},
  { id: "unrequested", label: "Received something we didn't ask for", hint: "Records that aren't on the request", type: "incorrect", scope: "gaps"},
  { id: "other", label: "Something else", hint: "Describe it below", type: "need_more", scope: "gaps"},
];

export const flagReasonMeta = (id: string | null | undefined) => FLAG_REASONS.find((r) => r.id === id);

/** True when the documents on this request should be hidden from the chart. */
export const isQuarantined = (r: { flagReason: FlagReason | null }) => Boolean(flagReasonMeta(r.flagReason)?.quarantine);
