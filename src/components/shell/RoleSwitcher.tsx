"use client";

import { useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, ChevronDown, Home, Moon, Sun } from "lucide-react";
import clsx from "clsx";
import { setTheme, switchUser } from "@/app/actions";
import { Avatar, RoleTag, buttonClass } from "@/components/ui";
import type { Theme } from "@/lib/theme";
import type { User } from "@/lib/types";
import { Popover } from "./Popover";

export function RoleSwitcher({ users, current, theme }: { users: User[]; current: User; theme: Theme }) {
  const router = useRouter();
  const [pending, start] = useTransition();

  const pick = (userId: string, close: () => void) => {
    close();
    start(async () => {
      await switchUser(userId);
      router.refresh();
    });
  };

  return (
    <Popover
      className="w-72 p-1.5"
      trigger={(open) => (
        <button
          type="button"
          className={clsx(
            "flex items-center gap-2 rounded-control py-1 pl-1 pr-2 text-left transition-colors hover:bg-muted-wash",
            open && "bg-muted-wash",
            pending && "opacity-60",
          )}
          aria-label="Switch demo user"
          aria-haspopup="menu"
          aria-expanded={open}
        >
          <Avatar initials={current.initials} role={current.role} size="sm" />
          <span className="hidden max-w-[9rem] leading-tight lg:block">
            <span className="block truncate text-sm font-medium text-ink">{current.name}</span>
            <span className="block truncate text-[11px] text-ink-muted">{current.title}</span>
          </span>
          <ChevronDown className="size-4 shrink-0 text-ink-muted" aria-hidden />
        </button>
      )}
    >
      {(close) => (
        <div>
          <p className="text-label px-2.5 pb-1.5 pt-2">View the demo as</p>
          {users.map((u) => (
            <button
              key={u.id}
              type="button"
              role="menuitem"
              onClick={() => pick(u.id, close)}
              className="flex w-full items-center gap-3 rounded-control px-2.5 py-2 text-left hover:bg-muted-wash"
            >
              <Avatar initials={u.initials} role={u.role} size="sm" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium text-ink">{u.name}</span>
                <span className="flex items-center gap-1.5 text-xs text-ink-muted">
                  <RoleTag role={u.role} />
                  <span className="truncate">{u.title}</span>
                </span>
              </span>
              {u.id === current.id && <Check className="size-4 text-violet" aria-hidden />}
            </button>
          ))}
          <div className="mt-1 border-t border-frost-line px-2.5 py-2">
            <p className="text-label mb-1.5">Theme</p>
            <div className="grid grid-cols-2 gap-1.5">
              {(
                [
                  ["day", "Day", Sun],
                  ["night", "Night shift", Moon],
                ] as const
              ).map(([value, label, Icon]) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={theme === value}
                  onClick={() =>
                    start(async () => {
                      await setTheme(value);
                      router.refresh();
                    })
                  }
                  className={clsx(buttonClass(theme === value ? "primary" : "secondary", "sm"), "w-full justify-center")}
                >
                  <Icon className="size-3.5" aria-hidden /> {label}
                </button>
              ))}
            </div>
          </div>
          <div className="border-t border-frost-line p-1.5">
            <Link
              href="/"
              onClick={close}
              className="flex w-full items-center gap-2 rounded-control px-2.5 py-2 text-sm text-ink-muted hover:bg-muted-wash hover:text-ink"
            >
              <Home className="size-4" aria-hidden /> Back to sign-in
            </Link>
          </div>
          <p className="px-2.5 pb-2 text-xs text-ink-muted">Demo only. Real deployments use hospital sign-in.</p>
        </div>
      )}
    </Popover>
  );
}
