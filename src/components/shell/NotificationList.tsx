"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import { CheckCheck } from "lucide-react";
import { markNotificationsRead } from "@/app/actions";
import { useDemoNow } from "@/components/clock";
import { ago } from "@/lib/format";
import type { AppNotification } from "@/lib/types";
import { NotificationIcon } from "./NotificationBell";

export function NotificationList({ items, serverNow }: { items: AppNotification[]; serverNow: number }) {
  const router = useRouter();
  const [, start] = useTransition();
  const t = useDemoNow() ?? serverNow;
  const unread = items.filter((n) => !n.readAt).length;

  return (
    <>
      <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3">
        <p className="text-sm text-slate-500">{unread ? `${unread} unread` : "All caught up"}</p>
        {unread > 0 && (
          <button type="button" onClick={() => start(() => markNotificationsRead())} className="inline-flex items-center gap-1 text-sm font-medium text-brand-700 hover:text-brand-800">
            <CheckCheck className="size-4" /> Mark all read
          </button>
        )}
      </div>
      <ul className="divide-y divide-slate-100">
        {items.length === 0 && <li className="px-5 py-12 text-center text-sm text-slate-500">No notifications yet.</li>}
        {items.map((n) => (
          <li key={n.id}>
            <button
              type="button"
              onClick={() =>
                start(async () => {
                  if (!n.readAt) await markNotificationsRead([n.id]);
                  router.push(n.href);
                })
              }
              className={clsx("flex w-full gap-3 px-5 py-4 text-left hover:bg-slate-50", !n.readAt && "bg-brand-50/50")}
            >
              <NotificationIcon kind={n.kind} />
              <span className="min-w-0 flex-1">
                <span className={clsx("block text-sm", n.readAt ? "text-slate-700" : "font-semibold text-slate-900")}>{n.title}</span>
                <span className="mt-0.5 block text-sm text-slate-500">{n.body}</span>
              </span>
              <span className="shrink-0 text-xs text-slate-400" suppressHydrationWarning>
                {ago(n.at, t)}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}
