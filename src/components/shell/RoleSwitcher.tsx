"use client";

import { useTransition } from "react";
import { Check, ChevronDown } from "lucide-react";
import clsx from "clsx";
import { switchUser } from "@/app/actions";
import { Avatar, RoleTag } from "@/components/ui";
import type { User } from "@/lib/types";
import { Popover } from "./Popover";

export function RoleSwitcher({ users, current }: { users: User[]; current: User }) {
  const [pending, start] = useTransition();
  return (
    <Popover
      className="w-72 p-1.5"
      trigger={(open) => (
        <button
          type="button"
          className={clsx("flex items-center gap-2 rounded-lg py-1 pl-1 pr-2 text-left transition-colors hover:bg-white/10", open && "bg-white/10", pending && "opacity-60")}
          aria-label="Switch demo user"
        >
          <Avatar initials={current.initials} role={current.role} size="sm" />
          <span className="hidden leading-tight sm:block">
            <span className="block text-sm font-medium text-white">{current.name}</span>
            <span className="block text-[11px] text-brand-100/80">{current.title}</span>
          </span>
          <ChevronDown className="size-4 text-brand-100/70" aria-hidden />
        </button>
      )}
    >
      {(close) => (
        <div>
          <p className="px-2.5 pb-1.5 pt-2 text-[11px] font-medium uppercase tracking-wide text-slate-400">View the demo as</p>
          {users.map((u) => (
            <button
              key={u.id}
              type="button"
              onClick={() => {
                close();
                start(() => switchUser(u.id));
              }}
              className="flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left hover:bg-slate-50"
            >
              <Avatar initials={u.initials} role={u.role} size="sm" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium">{u.name}</span>
                <span className="flex items-center gap-1.5 text-xs text-slate-500">
                  <RoleTag role={u.role} />
                  <span className="truncate">{u.title}</span>
                </span>
              </span>
              {u.id === current.id && <Check className="size-4 text-brand-600" aria-hidden />}
            </button>
          ))}
          <p className="border-t border-slate-100 px-2.5 py-2 text-xs text-slate-400">Demo only. Real deployments use hospital sign-in.</p>
        </div>
      )}
    </Popover>
  );
}
