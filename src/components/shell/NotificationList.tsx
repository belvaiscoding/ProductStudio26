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
      <div className="flex items-center justify-between border-b border-frost-line px-5 py-3">
        <p className="text-sm text-ink-muted">{unread ? `${unread} unread` : "All caught up"}</p>
        {unread > 0 && (
          <button type="button" onClick={() => start(() => markNotificationsRead())} className="inline-flex items-center gap-1 text-sm font-medium text-violet hover:text-violet">
            <CheckCheck className="size-4"/> Mark all read
          </button>
        )}
      </div>
      <ul className="divide-y divide-frost-line">
        {items.length === 0 && <li className="px-5 py-12 text-center text-sm text-ink-muted">No notifications yet.</li>}
        {items.map((n) => (
          <li key={n.id}>
            <button
              type="button" onClick={() =>
                start(async () => {
                  if (!n.readAt) await markNotificationsRead([n.id]);
                  router.push(n.href);
                })
              }
              className={clsx("flex w-full gap-3 px-5 py-4 text-left hover:bg-muted-wash", !n.readAt && "bg-violet-wash/60")}
            >
              <NotificationIcon kind={n.kind} />
              <span className="min-w-0 flex-1">
                <span className={clsx("block text-sm", n.readAt ? "text-ink": "font-semibold text-ink")}>{n.title}</span>
                <span className="mt-0.5 block text-sm text-ink-muted">{n.body}</span>
              </span>
              <span className="shrink-0 text-xs text-ink-muted" suppressHydrationWarning>
                {ago(n.at, t)}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}
