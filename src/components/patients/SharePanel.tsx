"use client";

import { useState, useTransition } from "react";
import { Loader2, UserPlus } from "lucide-react";
import { grantAccessAction } from "@/app/actions";
import { Avatar, RoleTag, buttonClass, inputClass } from "@/components/ui";
import type { User } from "@/lib/types";

/** Care team list plus "share with a teammate". Anyone with access can grant access. */
export function SharePanel({ patientId, team, others, grantedBy }: { patientId: string; team: User[]; others: User[]; grantedBy: Record<string, string> }) {
  const [pending, start] = useTransition();
  const [adding, setAdding] = useState(false);
  const [userId, setUserId] = useState(others[0]?.id ?? "");
  const [note, setNote] = useState("");

  const share = () =>
    start(async () => {
      await grantAccessAction(patientId, userId, note);
      setAdding(false);
      setNote("");
    });

  return (
    <div>
      <ul className="space-y-2.5 px-5 py-4">
        {team.map((u) => (
          <li key={u.id} className="flex items-center gap-3">
            <Avatar initials={u.initials} role={u.role} size="sm" />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium text-slate-800">{u.name}</span>
              <span className="block truncate text-xs text-slate-500">{grantedBy[u.id] ?? u.title}</span>
            </span>
            <RoleTag role={u.role} />
          </li>
        ))}
      </ul>
      <div className="border-t border-slate-100 px-5 py-3">
        {others.length === 0 ? (
          <p className="text-xs text-slate-500">Everyone on the unit already has access.</p>
        ) : adding ? (
          <div className="space-y-2">
            <select className={inputClass} value={userId} onChange={(e) => setUserId(e.target.value)} aria-label="Teammate">
              {others.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name} · {u.title}
                </option>
              ))}
            </select>
            <input className={inputClass} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note (optional), e.g. surgical consult" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setAdding(false)} className={buttonClass("ghost", "sm")}>
                Cancel
              </button>
              <button type="button" disabled={pending || !userId} onClick={share} className={buttonClass("primary", "sm")}>
                {pending && <Loader2 className="size-3.5 animate-spin" />} Share access
              </button>
            </div>
          </div>
        ) : (
          <button type="button" onClick={() => setAdding(true)} className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-700 hover:text-brand-800">
            <UserPlus className="size-4" /> Share with a teammate
          </button>
        )}
      </div>
    </div>
  );
}
