"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import Link from "next/link";
import clsx from "clsx";
import { AlertTriangle, Bell, CheckCheck, Eye, FileCheck2, FilePlus2, Inbox, Share2, Timer, UserPlus, UserX } from "lucide-react";
import { markNotificationsRead } from "@/app/actions";
import { useDemoNow } from "@/components/clock";
import { TickNumber } from "@/components/ui";
import { ago } from "@/lib/format";
import type { AppNotification, NotificationKind } from "@/lib/types";
import { Popover } from "./Popover";

const ICONS: Record<NotificationKind, { icon: typeof Bell; className: string }> = {
  records_arrived: { icon: Inbox, className: "bg-waiting-wash text-waiting" },
  filed: { icon: FileCheck2, className: "bg-filed-wash text-filed" },
  opened: { icon: Eye, className: "bg-violet-wash text-violet" },
  send_failed: { icon: AlertTriangle, className: "bg-rose-wash text-rose" },
  escalation: { icon: Timer, className: "bg-waiting-wash text-waiting" },
  followup: { icon: FilePlus2, className: "bg-periwinkle-wash text-periwinkle" },
  access_granted: { icon: Share2, className: "bg-violet-wash text-violet" },
  access_request: { icon: UserPlus, className: "bg-waiting-wash text-waiting" },
  access_denied: { icon: UserX, className: "bg-muted-wash text-ink-muted" },
};

export function NotificationIcon({ kind }: { kind: NotificationKind }) {
  const { icon: Icon, className } = ICONS[kind];
  return (
    <span className={clsx("flex size-8 shrink-0 items-center justify-center rounded-full", className)}>
      <Icon className="size-4" aria-hidden />
    </span>
  );
}

export function NotificationBell({ items, unread, serverNow }: { items: AppNotification[]; unread: number; serverNow: number }) {
  const router = useRouter();
  const [, start] = useTransition();
  const t = useDemoNow() ?? serverNow;

  return (
    <Popover
      className="w-[22rem] overflow-hidden"
      trigger={(open) => (
        <button
          type="button"
          aria-label={`Notifications, ${unread} unread`}
          className={clsx("relative flex size-9 items-center justify-center rounded-control text-ink hover:bg-muted-wash", open && "bg-muted-wash")}
        >
          <Bell className="size-5" aria-hidden />
          {unread > 0 && (
            <span className="absolute -right-0.5 -top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-rose-solid px-1 text-[10px] font-semibold text-on-solid ring-2 ring-mist">
              <TickNumber value={String(unread)} />
            </span>
          )}
        </button>
      )}
    >
      {(close) => (
        <div>
          <div className="flex items-center justify-between border-b border-frost-line px-4 py-3">
            <p className="text-sm font-semibold text-ink">Notifications</p>
            {unread > 0 && (
              <button type="button" onClick={() => start(() => markNotificationsRead())} className="inline-flex items-center gap-1 text-xs font-medium text-violet hover:opacity-80">
                <CheckCheck className="size-3.5" aria-hidden /> Mark all read
              </button>
            )}
          </div>
          <ul className="max-h-[26rem] divide-y divide-frost-line overflow-y-auto">
            {items.length === 0 && <li className="px-4 py-8 text-center text-sm text-ink-muted">You&apos;re all caught up.</li>}
            {items.map((n) => (
              <li key={n.id}>
                <button
                  type="button"
                  onClick={() => {
                    close();
                    start(async () => {
                      if (!n.readAt) await markNotificationsRead([n.id]);
                      router.push(n.href);
                    });
                  }}
                  className={clsx("flex w-full gap-3 px-4 py-3 text-left hover:bg-muted-wash", !n.readAt && "bg-violet-wash/60")}
                >
                  <NotificationIcon kind={n.kind} />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-start justify-between gap-2">
                      <span className={clsx("text-sm", n.readAt ? "text-ink-muted" : "font-semibold text-ink")}>{n.title}</span>
                      {!n.readAt && <span className="mt-1.5 size-2 shrink-0 rounded-full bg-violet" />}
                    </span>
                    <span className="mt-0.5 line-clamp-2 block text-xs text-ink-muted">{n.body}</span>
                    <span className="mt-1 block font-mono text-[11px] text-ink-muted tabular" suppressHydrationWarning>
                      {ago(n.at, t)}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <Link href="/notifications" onClick={close} className="block border-t border-frost-line px-4 py-2.5 text-center text-xs font-medium text-violet hover:bg-muted-wash">
            See all notifications
          </Link>
        </div>
      )}
    </Popover>
  );
}
