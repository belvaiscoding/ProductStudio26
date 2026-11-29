import { Lock } from "lucide-react";
import { Avatar, ButtonLink, Card } from "@/components/ui";
import type { User } from "@/lib/types";

/** Shown when the demo user isn't on this patient's care team. */
export function Locked({ patientLabel, team }: { patientLabel: string; team: User[] }) {
  return (
    <Card className="mx-auto mt-10 max-w-md p-8 text-center">
      <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-slate-100">
        <Lock className="size-5 text-slate-500" />
      </span>
      <h1 className="mt-4 text-lg font-semibold text-slate-900">You&apos;re not on {patientLabel}&apos;s care team</h1>
      <p className="mt-1 text-sm text-slate-500">Anyone on the team can share access with you. Ask one of them:</p>
      <div className="mt-4 flex justify-center -space-x-2">
        {team.map((u) => (
          <span key={u.id} title={u.name} className="rounded-full ring-2 ring-white">
            <Avatar initials={u.initials} role={u.role} />
          </span>
        ))}
      </div>
      <p className="mt-6 text-xs text-slate-400">Tip: use the user menu in the top right to switch to someone on the team.</p>
      <ButtonLink href="/" variant="secondary" className="mt-4">
        Back to requests
      </ButtonLink>
    </Card>
  );
}
