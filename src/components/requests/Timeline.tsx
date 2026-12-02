import clsx from "clsx";
import { AlertTriangle, BellRing, Check, Eye, FilePlus2, FileCheck2, Flag, Inbox, Send, Share2, Sparkles, Timer, RefreshCw, UserPlus, UserX } from "lucide-react";
import { dateTime } from "@/lib/format";
import type { AuditEvent, EventType, RecordRequest } from "@/lib/types";

const STEPS = [
  { key: "sent", label: "Sent"},
  { key: "opened", label: "Opened by HSP2"},
  { key: "records_sent", label: "Records sent"},
  { key: "filed", label: "Filed"},
] as const;

/** Four-step progress bar. Draft and failed sends sit before step one. */
export function StatusStepper({ r }: { r: RecordRequest }) {
  const times = [r.sentAt, r.openedAt, r.recordsSentAt, r.filedAt];
  const order = ["sent", "opened", "records_sent", "filed"];
  const reached = r.status === "draft"|| r.status === "send_failed"? (r.openedAt ? 1 : -1) : order.indexOf(r.status);
  const failed = r.status === "send_failed";

  return (
    <ol className="grid grid-cols-4 gap-2">
      {STEPS.map((s, i) => {
        const done = i <= reached;
        const isFailedStep = failed && i === 0 && !r.openedAt;
        return (
          <li key={s.key} className="min-w-0">
            <div className={clsx("h-1.5 rounded-full", isFailedStep ? "bg-rose": done ? "bg-violet": "bg-frost-line")} />
            <p className={clsx("mt-2 flex items-center gap-1 text-xs font-medium sm:text-sm", isFailedStep ? "text-rose": done ? "text-ink": "text-ink-muted")}>
              {isFailedStep ? <AlertTriangle className="size-3.5 shrink-0"/> : done ? <Check className="size-3.5 shrink-0 text-violet"/> : null}
              <span className="truncate">{isFailedStep ? "Send failed": s.label}</span>
            </p>
            <p className="text-[11px] text-ink-muted" suppressHydrationWarning>
              {done && times[i] ? dateTime(times[i]!) : "\u00a0"}
            </p>
          </li>
        );
      })}
    </ol>
  );
}

const EVENT_ICONS: Record<EventType, { icon: typeof Send; className: string }> = {
  created: { icon: Sparkles, className: "bg-muted-wash text-ink-muted"},
  sent: { icon: Send, className: "bg-periwinkle-wash text-periwinkle"},
  send_failed: { icon: AlertTriangle, className: "bg-rose-wash text-rose"},
  resent: { icon: RefreshCw, className: "bg-periwinkle-wash text-periwinkle"},
  reminder: { icon: BellRing, className: "bg-waiting-wash text-waiting"},
  opened: { icon: Eye, className: "bg-violet-wash text-violet"},
  records_sent: { icon: Inbox, className: "bg-waiting-wash text-waiting"},
  filed: { icon: FileCheck2, className: "bg-filed-wash text-filed"},
  flagged: { icon: Flag, className: "bg-rose-wash text-rose"},
  followup_created: { icon: FilePlus2, className: "bg-periwinkle-wash text-periwinkle"},
  access_granted: { icon: Share2, className: "bg-violet-wash text-violet"},
  access_requested: { icon: UserPlus, className: "bg-waiting-wash text-waiting"},
  access_denied: { icon: UserX, className: "bg-muted-wash text-ink-muted"},
  escalated: { icon: Timer, className: "bg-waiting-wash text-waiting"},
};

/** Audit log: every attempt, open, upload and filing, newest first. */
export function AuditLog({ events, showRequestCode }: { events: AuditEvent[]; showRequestCode?: Map<string, string> }) {
  return (
    <ol className="relative space-y-4 before:absolute before:bottom-2 before:left-[15px] before:top-2 before:w-px before:bg-frost-line">
      {events.map((e) => {
        const { icon: Icon, className } = EVENT_ICONS[e.type];
        return (
          <li key={e.id} className="relative flex gap-3">
            <span className={clsx("relative z-10 flex size-8 shrink-0 items-center justify-center rounded-full ring-4 ring-surface", className)}>
              <Icon className="size-4" aria-hidden />
            </span>
            <div className="min-w-0 pt-0.5">
              <p className="text-sm text-ink">{e.message}</p>
              {e.detail && <p className="mt-0.5 text-xs text-ink-muted">{e.detail}</p>}
              <p className="mt-0.5 text-[11px] text-ink-muted" suppressHydrationWarning>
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
