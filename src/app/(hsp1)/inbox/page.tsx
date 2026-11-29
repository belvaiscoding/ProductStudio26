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
  const side: Side = sp.side === "hsp1" || sp.side === "hsp2" ? sp.side : "all";
  const request = sp.request ? repo.requestById(sp.request) : undefined;
  const t = now();

  const emails = repo.allEmails().filter((e) => (side === "all" || e.side === side) && (!request || e.requestId === request.id));
  const selected = emails.find((e) => e.id === sp.email) ?? emails[0];
  const href = (patch: Record<string, string | undefined>) => {
    const q = new URLSearchParams();
    const next = { side: side === "all" ? undefined : side, request: request?.id, email: undefined, ...patch };
    for (const [k, v] of Object.entries(next)) if (v) q.set(k, v);
    const s = q.toString();
    return `/inbox${s ? `?${s}` : ""}`;
  };

  return (
    <>
      <PageHeader
        title="Mock inbox"
        subtitle="Every email Serona would send, to Mercy Ridge staff (HSP1) and to the other hospitals (HSP2). Nothing actually leaves the demo."
      />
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
            href={href({ side: value === "all" ? undefined : value })}
            className={clsx("rounded-full px-3 py-1.5 text-sm font-medium", side === value ? "bg-brand-700 text-white" : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50")}
          >
            {label}
          </Link>
        ))}
        {request && (
          <Link href={href({ request: undefined })} className="inline-flex items-center gap-1 rounded-full bg-slate-800 px-3 py-1.5 text-sm text-white">
            {request.code} <X className="size-3.5" />
          </Link>
        )}
      </div>

      <Card className="grid overflow-hidden md:grid-cols-[minmax(0,22rem)_1fr]">
        <ul className="max-h-[70vh] divide-y divide-slate-100 overflow-y-auto border-b border-slate-200 md:border-b-0 md:border-r">
          {emails.length === 0 && <li className="px-5 py-12 text-center text-sm text-slate-500">No emails.</li>}
          {emails.map((e) => (
            <li key={e.id}>
              <Link href={href({ email: e.id })} className={clsx("block px-4 py-3", selected?.id === e.id ? "bg-brand-50" : "hover:bg-slate-50")}>
                <span className="flex items-center justify-between gap-2">
                  <span className="truncate text-sm font-medium text-slate-900">{e.toName}</span>
                  <span className="shrink-0 text-[11px] text-slate-400">{ago(e.at, t)}</span>
                </span>
                <span className="block truncate text-sm text-slate-700">{e.subject}</span>
                <span className="mt-1 inline-block rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-slate-500">{e.side === "hsp1" ? "HSP1" : "HSP2"}</span>
              </Link>
            </li>
          ))}
        </ul>

        {selected ? (
          <article className="min-w-0 bg-slate-50/60 p-4 sm:p-6">
            <div className="mx-auto max-w-xl rounded-xl border border-slate-200 bg-white shadow-sm">
              <div className="border-b border-slate-100 px-6 py-4">
                <h2 className="text-lg font-semibold text-slate-900">{selected.subject}</h2>
                <dl className="mt-2 space-y-0.5 text-xs text-slate-500">
                  <div>
                    <dt className="inline">From: </dt>
                    <dd className="inline text-slate-700">{selected.fromName} &lt;no-reply@serona.example&gt;</dd>
                  </div>
                  <div>
                    <dt className="inline">To: </dt>
                    <dd className="inline text-slate-700">
                      {selected.toName} &lt;{selected.toEmail}&gt;
                    </dd>
                  </div>
                  <div>{weekdayTime(selected.at)}</div>
                </dl>
              </div>
              <div className="px-6 py-5">
                <div className="mb-4 flex items-center gap-2">
                  <span className="flex size-7 items-center justify-center rounded-md bg-brand-700 text-xs font-bold text-white">S</span>
                  <span className="font-semibold text-brand-800">Serona</span>
                </div>
                <div className="whitespace-pre-line text-sm leading-relaxed text-slate-700">{selected.body}</div>
                {selected.ctaHref && (
                  <Link href={selected.ctaHref} target={selected.ctaHref.startsWith("/r/") ? "_blank" : undefined} className="mt-5 inline-flex h-10 items-center rounded-lg bg-brand-600 px-5 text-sm font-semibold text-white hover:bg-brand-700">
                    {selected.ctaLabel ?? "Open"}
                  </Link>
                )}
                <p className="mt-6 flex items-center gap-1.5 border-t border-slate-100 pt-4 text-[11px] text-slate-400">
                  <Lock className="size-3" /> Serona never puts full patient details in email. Open the secure link to view.
                </p>
              </div>
            </div>
          </article>
        ) : (
          <div className="flex items-center justify-center p-12 text-slate-300">
            <Mail className="size-10" />
          </div>
        )}
      </Card>
    </>
  );
}
