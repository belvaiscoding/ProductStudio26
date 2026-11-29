"use client";

import { useState, useTransition } from "react";
import clsx from "clsx";
import { BadgeCheck, BellRing, Loader2, RefreshCw, Send, Users } from "lucide-react";
import { resendAction, sendDraftAction } from "@/app/actions";
import { buttonClass } from "@/components/ui";
import type { Contact } from "@/lib/types";

/** Send / resend / remind, with an optional switch to another verified contact at the same facility. */
export function SendControls({
  requestId,
  mode,
  contacts,
  currentContactId,
  quiet,
}: {
  requestId: string;
  mode: "draft" | "resend" | "reminder";
  contacts: Contact[];
  currentContactId: string;
  quiet?: boolean;
}) {
  const [pending, start] = useTransition();
  const [picking, setPicking] = useState(false);
  const [contactId, setContactId] = useState(currentContactId);
  const current = contacts.find((c) => c.id === contactId);

  const go = () =>
    start(async () => {
      if (mode === "draft" && contactId === currentContactId) await sendDraftAction(requestId);
      else await resendAction(requestId, contactId, mode === "reminder");
      setPicking(false);
    });

  const label = mode === "draft" ? "Send now" : mode === "resend" ? "Resend" : "Send reminder";
  const Icon = mode === "draft" ? Send : mode === "resend" ? RefreshCw : BellRing;
  const variant = quiet ? "secondary" : mode === "resend" ? "danger" : mode === "reminder" ? "warning" : "primary";

  return (
    <div className="flex flex-col items-stretch gap-2 sm:items-end">
      <div className="flex flex-wrap items-center gap-2">
        {contacts.length > 1 && (
          <button type="button" onClick={() => setPicking((p) => !p)} className={buttonClass("secondary", "md")}>
            <Users className="size-4" /> {picking ? "Keep contact" : "Different contact"}
          </button>
        )}
        <button type="button" disabled={pending} onClick={go} className={buttonClass(variant, "md")}>
          {pending ? <Loader2 className="size-4 animate-spin" /> : <Icon className="size-4" />} {label}
          {contactId !== currentContactId && current ? ` to ${current.name.split(" ")[0]}` : ""}
        </button>
      </div>
      {picking && (
        <div className="w-full space-y-1.5 rounded-lg border border-slate-200 bg-white p-2 sm:w-96">
          {contacts.map((c) => (
            <label key={c.id} className={clsx("flex cursor-pointer items-center gap-3 rounded-md px-2.5 py-2 text-left", contactId === c.id ? "bg-brand-50 ring-1 ring-brand-300" : "hover:bg-slate-50")}>
              <input type="radio" className="accent-brand-600" checked={contactId === c.id} onChange={() => setContactId(c.id)} />
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium text-slate-800">
                  {c.name}
                  {c.id === currentContactId && <span className="ml-1 text-xs font-normal text-slate-400">current</span>}
                </span>
                <span className="block truncate text-xs text-slate-500">
                  {c.title} · {c.email}
                </span>
              </span>
              <BadgeCheck className="size-4 shrink-0 text-brand-600" aria-label="Verified" />
            </label>
          ))}
        </div>
      )}
    </div>
  );
}
