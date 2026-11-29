import type { RequestItem, Segment } from "./types";

export type CoverageStatus = "received" | "out_of_range" | "missing";

export interface ItemCoverage {
  item: RequestItem;
  status: CoverageStatus;
  matches: Segment[];
}

export function inRange(date: string | null, item: Pick<RequestItem, "dateFrom" | "dateTo">) {
  if (!date) return true;
  return date >= item.dateFrom && date <= item.dateTo;
}

/** Picks the requested item a labeled document satisfies, preferring one whose time frame fits. */
export function matchItem(items: RequestItem[], recordType: string, date: string | null): RequestItem | undefined {
  const sameType = items.filter((i) => i.recordType === recordType);
  return sameType.find((i) => inRange(date, i)) ?? sameType[0];
}

/** Checks filed documents against what the doctor asked for. */
export function coverage(items: RequestItem[], segments: Segment[]) {
  const filed = segments.filter((s) => s.status === "filed");
  const perItem: ItemCoverage[] = items.map((item) => {
    const matches = filed.filter((s) => s.requestItemId === item.id);
    const fits = matches.filter((s) => inRange(s.documentDate, item));
    return {
      item,
      matches,
      status: fits.length > 0 ? "received" : matches.length > 0 ? "out_of_range" : "missing",
    };
  });
  const extras = filed.filter((s) => !s.requestItemId || !items.some((i) => i.id === s.requestItemId));
  const received = perItem.filter((c) => c.status === "received").length;
  return { perItem, extras, received, total: items.length, gaps: perItem.filter((c) => c.status !== "received") };
}
