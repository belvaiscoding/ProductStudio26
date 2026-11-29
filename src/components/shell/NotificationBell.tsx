"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import Link from "next/link";
import clsx from "clsx";
import { AlertTriangle, Bell, CheckCheck, Eye, FileCheck2, FilePlus2, Inbox, Share2, Timer, UserPlus, UserX } from "lucide-react";
import { markNotificationsRead } from "@/app/actions";
import { useDemoNow } from "@/components/clock";
import { ago } from "@/lib/format";
import type { AppNotification, NotificationKind } from "@/lib/types";
import { Popover } from "./Popover";

const ICONS: Record<NotificationKind, { icon: typeof Bell; className: string }> = {
  records_arrived: { icon: Inbox, className: "bg-amber-100 text-amber-700" },
  filed: { icon: FileCheck2, className: "bg-emerald-100 text-emerald-700" },
  opened: { icon: Eye, className: "bg-violet-100 text-violet-700" },
  send_failed: { icon: AlertTriangle, className: "bg-rose-100 text-rose-700" },
  escalation: { icon: Timer, className: "bg-orange-100 text-orange-700" },
  followup: { icon: FilePlus2, className: "bg-sky-100 text-sky-700" },
  access_granted: { icon: Share2, className: "bg-brand-100 text-brand-700" },
  access_request: { icon: UserPlus, className: "bg-sun-100 text-sun-500" },
  access_denied: { icon: UserX, className: "bg-slate-100 text-slate-600" },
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
        <button type="button" aria-label={`Notifications, ${unread} unread`} className={clsx("relative flex size-9 items-center justify-center rounded-lg text-white hover:bg-white/10", open && "bg-white/10")}>
          <Bell className="size-5" aria-hidden />
          {unread > 0 && (
            <span className="absolute -right-0.5 -top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-semibold text-white ring-2 ring-brand-800">
              {unread}
            </span>
          )}
        </button>
      )}
    >
      {(close) => (
        <div>
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
            <p className="text-sm font-semibold">Notifications</p>
            {unread > 0 && (
              <button type="button" onClick={() => start(() => markNotificationsRead())} className="inline-flex items-center gap-1 text-xs font-medium text-brand-700 hover:text-brand-800">
                <CheckCheck className="size-3.5" aria-hidden /> Mark all read
              </button>
            )}
          </div>
          <ul className="max-h-[26rem] divide-y divide-slate-100 overflow-y-auto">
            {items.length === 0 && <li className="px-4 py-8 text-center text-sm text-slate-500">You're all caught up.</li>}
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
                  className={clsx("flex w-full gap-3 px-4 py-3 text-left hover:bg-slate-50", !n.readAt && "bg-brand-50/50")}
                >
                  <NotificationIcon kind={n.kind} />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-start justify-between gap-2">
                      <span className={clsx("text-sm", n.readAt ? "text-slate-700" : "font-semibold text-slate-900")}>{n.title}</span>
                      {!n.readAt && <span className="mt-1.5 size-2 shrink-0 rounded-full bg-brand-500" />}
                    </span>
                    <span className="mt-0.5 line-clamp-2 block text-xs text-slate-500">{n.body}</span>
                    <span className="mt-1 block text-[11px] text-slate-400" suppressHydrationWarning>
                      {ago(n.at, t)}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <Link href="/notifications" onClick={close} className="block border-t border-slate-100 px-4 py-2.5 text-center text-xs font-medium text-brand-700 hover:bg-slate-50">
            See all notifications
          </Link>
        </div>
      )}
    </Popover>
  );
}
