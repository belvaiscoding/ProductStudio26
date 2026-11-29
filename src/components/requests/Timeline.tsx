import clsx from "clsx";
import { AlertTriangle, BellRing, Check, Eye, FilePlus2, FileCheck2, Flag, Inbox, Send, Share2, Sparkles, Timer, RefreshCw, UserPlus, UserX } from "lucide-react";
import { dateTime } from "@/lib/format";
import type { AuditEvent, EventType, RecordRequest } from "@/lib/types";

const STEPS = [
  { key: "sent", label: "Sent" },
  { key: "opened", label: "Opened by HSP2" },
  { key: "records_sent", label: "Records sent" },
  { key: "filed", label: "Filed" },
] as const;

/** Four-step progress bar. Draft and failed sends sit before step one. */
export function StatusStepper({ r }: { r: RecordRequest }) {
  const times = [r.sentAt, r.openedAt, r.recordsSentAt, r.filedAt];
  const order = ["sent", "opened", "records_sent", "filed"];
  const reached = r.status === "draft" || r.status === "send_failed" ? (r.openedAt ? 1 : -1) : order.indexOf(r.status);
  const failed = r.status === "send_failed";

  return (
    <ol className="grid grid-cols-4 gap-2">
      {STEPS.map((s, i) => {
        const done = i <= reached;
        const isFailedStep = failed && i === 0 && !r.openedAt;
        return (
          <li key={s.key} className="min-w-0">
            <div className={clsx("h-1.5 rounded-full", isFailedStep ? "bg-rose-500" : done ? "bg-brand-600" : "bg-slate-200")} />
            <p className={clsx("mt-2 flex items-center gap-1 text-xs font-medium sm:text-sm", isFailedStep ? "text-rose-700" : done ? "text-slate-900" : "text-slate-400")}>
              {isFailedStep ? <AlertTriangle className="size-3.5 shrink-0" /> : done ? <Check className="size-3.5 shrink-0 text-brand-600" /> : null}
              <span className="truncate">{isFailedStep ? "Send failed" : s.label}</span>
            </p>
            <p className="text-[11px] text-slate-400" suppressHydrationWarning>
              {done && times[i] ? dateTime(times[i]!) : "\u00a0"}
            </p>
          </li>
        );
      })}
    </ol>
  );
}

const EVENT_ICONS: Record<EventType, { icon: typeof Send; className: string }> = {
  created: { icon: Sparkles, className: "bg-slate-100 text-slate-600" },
  sent: { icon: Send, className: "bg-sky-100 text-sky-700" },
  send_failed: { icon: AlertTriangle, className: "bg-rose-100 text-rose-700" },
  resent: { icon: RefreshCw, className: "bg-sky-100 text-sky-700" },
  reminder: { icon: BellRing, className: "bg-orange-100 text-orange-700" },
  opened: { icon: Eye, className: "bg-violet-100 text-violet-700" },
  records_sent: { icon: Inbox, className: "bg-amber-100 text-amber-700" },
  filed: { icon: FileCheck2, className: "bg-emerald-100 text-emerald-700" },
  flagged: { icon: Flag, className: "bg-rose-100 text-rose-700" },
  followup_created: { icon: FilePlus2, className: "bg-sky-100 text-sky-700" },
  access_granted: { icon: Share2, className: "bg-brand-100 text-brand-700" },
  access_requested: { icon: UserPlus, className: "bg-sun-100 text-sun-500" },
  access_denied: { icon: UserX, className: "bg-slate-100 text-slate-600" },
  escalated: { icon: Timer, className: "bg-orange-100 text-orange-700" },
};

/** Audit log: every attempt, open, upload and filing, newest first. */
export function AuditLog({ events, showRequestCode }: { events: AuditEvent[]; showRequestCode?: Map<string, string> }) {
  return (
    <ol className="relative space-y-4 before:absolute before:bottom-2 before:left-[15px] before:top-2 before:w-px before:bg-slate-200">
      {events.map((e) => {
        const { icon: Icon, className } = EVENT_ICONS[e.type];
        return (
          <li key={e.id} className="relative flex gap-3">
            <span className={clsx("relative z-10 flex size-8 shrink-0 items-center justify-center rounded-full ring-4 ring-white", className)}>
              <Icon className="size-4" aria-hidden />
            </span>
            <div className="min-w-0 pt-0.5">
              <p className="text-sm text-slate-800">{e.message}</p>
              {e.detail && <p className="mt-0.5 text-xs text-slate-500">{e.detail}</p>}
              <p className="mt-0.5 text-[11px] text-slate-400" suppressHydrationWarning>
                {dateTime(e.at)} · {e.actorName}
                {showRequestCode && e.requestId && showRequestCode.get(e.requestId) ? ` · ${showRequestCode.get(e.requestId)}` : ""}
              </p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
