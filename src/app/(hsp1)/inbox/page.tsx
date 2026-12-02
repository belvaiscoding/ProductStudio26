import Link from "next/link";
import clsx from "clsx";
import { Lock, Mail, X } from "lucide-react";
import { Card, PageHeader } from "@/components/ui";
import { now } from "@/lib/clock";
import { ago, weekdayTime } from "@/lib/format";
import * as repo from "@/lib/repo";

type Side = "all" | "hsp1" | "hsp2";

export default async function InboxPage({ searchParams }: { searchParams: Promise<{ side?: string; email?: string; request?: string }> }) {
  const sp = await searchParams;
  const side: Side = sp.side === "hsp1"|| sp.side === "hsp2"? sp.side : "all";
  const request = sp.request ? repo.requestById(sp.request) : undefined;
  const t = now();

  const emails = repo.allEmails().filter((e) => (side === "all"|| e.side === side) && (!request || e.requestId === request.id));
  const selected = emails.find((e) => e.id === sp.email) ?? emails[0];
  const href = (patch: Record<string, string | undefined>) => {
    const q = new URLSearchParams();
    const next = { side: side === "all"? undefined : side, request: request?.id, email: undefined, ...patch };
    for (const [k, v] of Object.entries(next)) if (v) q.set(k, v);
    const s = q.toString();
    return `/inbox${s ? `?${s}` : ""}`;
  };

  return (
    <>
      <PageHeader
        title="Mock inbox" subtitle="Every email Serona would send, to Mercy Ridge staff (HSP1) and to the other hospitals (HSP2). Nothing actually leaves the demo."/>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {(
          [
            ["all", "All"],
            ["hsp1", "To Mercy Ridge (HSP1)"],
            ["hsp2", "To other hospitals (HSP2)"],
          ] as const
        ).map(([value, label]) => (
          <Link
            key={value}
            href={href({ side: value === "all"? undefined : value })}
            className={clsx("rounded-full px-3 py-1.5 text-sm font-medium", side === value ? "bg-violet text-ink": "bg-surface text-ink-muted ring-1 ring-frost-line hover:bg-muted-wash")}
          >
            {label}
          </Link>
        ))}
        {request && (
          <Link href={href({ request: undefined })} className="inline-flex items-center gap-1 rounded-full bg-ink px-3 py-1.5 text-sm text-ink">
            {request.code} <X className="size-3.5"/>
          </Link>
        )}
      </div>

      <Card className="grid overflow-hidden md:grid-cols-[minmax(0,22rem)_1fr]">
        <ul className="max-h-[70vh] divide-y divide-frost-line overflow-y-auto border-b border-frost-line md:border-b-0 md:border-r">
          {emails.length === 0 && <li className="px-5 py-12 text-center text-sm text-ink-muted">No emails.</li>}
          {emails.map((e) => (
            <li key={e.id}>
              <Link href={href({ email: e.id })} className={clsx("block px-4 py-3", selected?.id === e.id ? "bg-violet-wash": "hover:bg-muted-wash")}>
                <span className="flex items-center justify-between gap-2">
                  <span className="truncate text-sm font-medium text-ink">{e.toName}</span>
                  <span className="shrink-0 text-[11px] text-ink-muted">{ago(e.at, t)}</span>
                </span>
                <span className="block truncate text-sm text-ink">{e.subject}</span>
                <span className="mt-1 inline-block rounded bg-muted-wash px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-ink-muted">{e.side === "hsp1"? "HSP1": "HSP2" }</span>
              </Link>
            </li>
          ))}
        </ul>

        {selected ? (
          <article className="min-w-0 bg-muted-wash p-4 sm:p-6">
            <div className="mx-auto max-w-xl rounded-panel border border-frost-line bg-surface ">
              <div className="border-b border-frost-line px-6 py-4">
                <h2 className="text-lg font-semibold text-ink">{selected.subject}</h2>
                <dl className="mt-2 space-y-0.5 text-xs text-ink-muted">
                  <div>
                    <dt className="inline">From: </dt>
                    <dd className="inline text-ink">{selected.fromName} &lt;no-reply@serona.example&gt;</dd>
                  </div>
                  <div>
                    <dt className="inline">To: </dt>
                    <dd className="inline text-ink">
                      {selected.toName} &lt;{selected.toEmail}&gt;
                    </dd>
                  </div>
                  <div>{weekdayTime(selected.at)}</div>
                </dl>
              </div>
              <div className="px-6 py-5">
                <div className="mb-4 flex items-center gap-2">
                  <span className="flex size-7 items-center justify-center rounded-control bg-violet text-xs font-bold text-surface">S</span>
                  <span className="font-semibold text-violet">Serona</span>
                </div>
                <div className="whitespace-pre-line text-sm leading-relaxed text-ink">{selected.body}</div>
                {selected.ctaHref && (
                  <Link href={selected.ctaHref} target={selected.ctaHref.startsWith("/r/") ? "_blank": undefined} className="mt-5 inline-flex h-10 items-center rounded-control bg-violet px-5 text-sm font-semibold text-ink hover:opacity-90">
                    {selected.ctaLabel ?? "Open"}
                  </Link>
                )}
                <p className="mt-6 flex items-center gap-1.5 border-t border-frost-line pt-4 text-[11px] text-ink-muted">
                  <Lock className="size-3"/> Serona never puts full patient details in email. Open the secure link to view.
                </p>
              </div>
            </div>
          </article>
        ) : (
          <div className="flex items-center justify-center p-12 text-ink-muted">
            <Mail className="size-10"/>
          </div>
        )}
      </Card>
    </>
  );
}
