"use client";

import { useFormStatus } from "react-dom";
import { Check, Loader2 } from "lucide-react";
import { enterAsUser } from "@/app/actions";
import { Avatar, RoleTag } from "@/components/ui";
import type { User } from "@/lib/types";

/** Staff account picker on the home page. Sets the session cookie and opens the portal. */
export function EnterAs({ users, currentId }: { users: User[]; currentId: string }) {
  return (
    <ul className="divide-y divide-frost-line">
      {users.map((u) => (
        <li key={u.id}>
          <form action={enterAsUser.bind(null, u.id)}>
            <EnterRow user={u} active={u.id === currentId} />
          </form>
        </li>
      ))}
    </ul>
  );
}

function EnterRow({ user, active }: { user: User; active: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="flex w-full items-center gap-3 px-5 py-3.5 text-left transition-colors hover:bg-muted-wash disabled:opacity-60"
    >
      <Avatar initials={user.initials} role={user.role} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium text-ink">{user.name}</span>
        <span className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-ink-muted">
          <RoleTag role={user.role} />
          <span className="truncate">{user.title}</span>
          <span className="text-ink-muted">· {user.unit}</span>
        </span>
      </span>
      {pending ? (
        <Loader2 className="size-4 shrink-0 animate-spin text-violet" aria-hidden />
      ) : active ? (
        <Check className="size-4 shrink-0 text-violet" aria-hidden />
      ) : (
        <span className="text-xs font-medium text-violet">Enter</span>
      )}
    </button>
  );
}
