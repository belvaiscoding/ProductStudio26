"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import { Loader2 } from "lucide-react";
import { portalCreateAccountAction, portalGuestAction, portalSignInAction, portalSignOutAction } from "@/app/actions";
import { Label, buttonClass, inputClass } from "@/components/ui";

type Mode = "signin" | "create";

/** Sign in or create an account to open a secure request. Email and organization come pre-filled from the invite. */
export function PortalAuth({ token, email, organization, name }: { token: string; email: string; organization: string; name: string }) {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("create");
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const submit = (form: FormData) => {
    setError(null);
    start(async () => {
      const res = mode === "signin" ? await portalSignInAction(token, form) : await portalCreateAccountAction(token, form);
      if (res.ok) router.refresh();
      else setError(res.error);
    });
  };

  return (
    <div>
      <div role="tablist" className="grid grid-cols-2 border-b border-frost-line text-sm font-medium">
        {(
          [
            ["create", "Create account"],
            ["signin", "Sign in"],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={mode === value}
            onClick={() => (setMode(value), setError(null))}
            className={clsx("h-11 transition-colors", mode === value ? "border-b-2 border-violet text-violet" : "text-ink-muted hover:text-ink")}
          >
            {label}
          </button>
        ))}
      </div>

      <form action={submit} className="space-y-4 p-5">
        {mode === "create" && (
          <div>
            <Label htmlFor="portal-name">Full name</Label>
            <input id="portal-name" name="name" required autoComplete="name" defaultValue={name} className={inputClass} />
          </div>
        )}
        <div>
          <Label htmlFor="portal-email">Work email</Label>
          <input id="portal-email" name="email" type="email" required autoComplete="email" defaultValue={email} className={inputClass} />
        </div>
        {mode === "create" && (
          <div>
            <Label htmlFor="portal-org">Hospital or practice</Label>
            <input id="portal-org" name="organization" autoComplete="organization" defaultValue={organization} className={inputClass} />
          </div>
        )}
        <div>
          <Label htmlFor="portal-password" hint={mode === "create" ? "(8 characters or more)" : undefined}>
            Password
          </Label>
          <input
            id="portal-password"
            name="password"
            type="password"
            required
            minLength={mode === "create" ? 8 : undefined}
            autoComplete={mode === "create" ? "new-password" : "current-password"}
            className={inputClass}
          />
        </div>

        {error && (
          <p role="alert" className="rounded-control bg-rose-wash px-3 py-2 text-sm text-rose">
            {error}
          </p>
        )}

        <button type="submit" disabled={pending} className={clsx(buttonClass("primary", "lg"), "w-full")}>
          {pending && <Loader2 className="size-5 animate-spin" aria-hidden />}
          {mode === "create" ? "Create account and open request" : "Sign in and open request"}
        </button>
      </form>

      <div className="border-t border-frost-line px-5 py-4 text-sm text-ink-muted">
        Only sending this once?{" "}
        <button
          type="button"
          disabled={pending}
          onClick={() =>
            start(async () => {
              await portalGuestAction(token);
              router.refresh();
            })
          }
          className="font-medium text-violet hover:underline"
        >
          Continue without an account
        </button>
      </div>
    </div>
  );
}

export function PortalSignOut({ name }: { name: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <span className="inline-flex items-center gap-2 text-xs text-ink-muted">
      Signed in as <span className="font-medium text-ink">{name}</span>
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          start(async () => {
            await portalSignOutAction();
            router.refresh();
          })
        }
        className="font-medium text-violet hover:underline"
      >
        Sign out
      </button>
    </span>
  );
}
