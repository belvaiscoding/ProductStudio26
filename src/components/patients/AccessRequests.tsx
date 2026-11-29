"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Check, Loader2, X } from "lucide-react";
import { decideAccessAction } from "@/app/actions";
import { Avatar, RoleTag, buttonClass } from "@/components/ui";
import type { Role } from "@/lib/types";

export interface PendingItem {
  id: string;
  patientId: string;
  /** Shown when the list spans several patients (the dashboard). */
  patientLabel?: string;
  name: string;
  initials: string;
  role: Role;
  title: string;
  reason: string;
  note: string | null;
  /** Pre-formatted on the server ("12m ago"). */
  when: string;
}

/** Approve or deny requests to join a care team. One tap each, with the result shown in place. */
export function AccessRequests({ items }: { items: PendingItem[] }) {
  if (items.length === 0) return null;
  return (
    <ul className="divide-y divide-sun-300/40">
      {items.map((item, i) => (
        <Row key={item.id} item={item} index={i} />
      ))}
    </ul>
  );
}

function Row({ item, index }: { item: PendingItem; index: number }) {
  const [pending, start] = useTransition();
  const [result, setResult] = useState<"approve" | "deny" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const decide = (decision: "approve" | "deny") => {
    setError(null);
    start(async () => {
      const res = await decideAccessAction(item.id, decision);
      if (res.ok) setResult(decision);
      else setError(res.error);
    });
  };

  return (
    <li className="animate-stagger flex flex-wrap items-center gap-x-3 gap-y-2 px-5 py-3.5" style={{ "--i": index } as React.CSSProperties}>
      <Avatar initials={item.initials} role={item.role} />
      <div className="min-w-[10rem] flex-1">
        <p className="text-sm font-medium text-slate-900">
          {item.name} <RoleTag role={item.role} />
        </p>
        <p className="text-sm text-slate-600">
          {item.patientLabel && (
            <>
              wants to join{" "}
              <Link href={`/patients/${item.patientId}#care-team`} className="font-medium text-brand-700 hover:underline">
                {item.patientLabel}
              </Link>
              {" · "}
            </>
          )}
          {item.reason}
          {item.note && <span className="text-slate-500"> · &ldquo;{item.note}&rdquo;</span>}
        </p>
        <p className="text-xs text-slate-400">{item.when}</p>
        {error && <p className="mt-1 text-xs text-rose-700">{error}</p>}
      </div>
      {result ? (
        <span className="animate-pop-in inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-sm font-medium text-slate-700 ring-1 ring-slate-200">
          {result === "approve" ? <Check className="size-4 text-emerald-600" /> : <X className="size-4 text-slate-500" />}
          {result === "approve" ? `${item.name.split(" ")[0]} added` : "Declined"}
        </span>
      ) : (
        <div className="flex gap-2">
          <button type="button" disabled={pending} onClick={() => decide("deny")} className={buttonClass("secondary", "sm")}>
            Deny
          </button>
          <button type="button" disabled={pending} onClick={() => decide("approve")} className={buttonClass("primary", "sm")}>
            {pending ? <Loader2 className="size-3.5 animate-spin" /> : <Check className="size-3.5" />} Approve
          </button>
        </div>
      )}
    </li>
  );
}
