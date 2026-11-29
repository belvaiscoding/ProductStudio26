const MIN = 60_000;
const HR = 60 * MIN;
const DAY = 24 * HR;

export function duration(ms: number): string {
  const v = Math.max(0, ms);
  if (v < MIN) return "just now";
  if (v < HR) return `${Math.floor(v / MIN)}m`;
  if (v < DAY) {
    const h = Math.floor(v / HR);
    const m = Math.floor((v % HR) / MIN);
    return m ? `${h}h ${m}m` : `${h}h`;
  }
  const d = Math.floor(v / DAY);
  const h = Math.floor((v % DAY) / HR);
  return h ? `${d}d ${h}h` : `${d}d`;
}

export function ago(ms: number, now: number): string {
  const d = now - ms;
  return d < MIN ? "just now" : `${duration(d)} ago`;
}

export function dateTime(ms: number): string {
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).format(ms);
}

export function time(ms: number): string {
  return new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" }).format(ms);
}

export function weekdayTime(ms: number): string {
  return new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).format(ms);
}

/** "2023-06-14" to "Jun 14, 2023", without time-zone drift. */
export function isoDay(iso: string | null | undefined): string {
  if (!iso) return "Undated";
  const [y, m, d] = iso.split("-").map(Number);
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }).format(Date.UTC(y, m - 1, d));
}

export function monthYear(iso: string): string {
  const [y, m] = iso.split("-").map(Number);
  return new Intl.DateTimeFormat("en-US", { month: "short", year: "numeric", timeZone: "UTC" }).format(Date.UTC(y, m - 1, 1));
}

export function range(from: string, to: string): string {
  return `${monthYear(from)} – ${monthYear(to)}`;
}

export function age(dob: string, now: number): number {
  const [y, m, d] = dob.split("-").map(Number);
  const t = new Date(now);
  let a = t.getFullYear() - y;
  if (t.getMonth() + 1 < m || (t.getMonth() + 1 === m && t.getDate() < d)) a--;
  return a;
}

export function bytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${Math.round(n / 1024)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}

export function plural(n: number, word: string, pluralWord = `${word}s`) {
  return `${n} ${n === 1 ? word : pluralWord}`;
}
