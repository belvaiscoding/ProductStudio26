import Link from "next/link";
import { Plus } from "lucide-react";
import { ClockProvider } from "@/components/clock";
import { Logo } from "@/components/Logo";
import { DemoControls } from "@/components/shell/DemoControls";
import { HeaderSearch } from "@/components/shell/HeaderSearch";
import { NavLinks } from "@/components/shell/NavLinks";
import { PageTransition } from "@/components/shell/PageTransition";
import { NotificationBell } from "@/components/shell/NotificationBell";
import { RoleSwitcher } from "@/components/shell/RoleSwitcher";
import { getSetting } from "@/lib/db";
import { clockOffset, escalationSettings, now } from "@/lib/clock";
import * as repo from "@/lib/repo";
import { currentUser } from "@/lib/session";
import { patientShort, syncEscalations } from "@/lib/workflow";

export default async function Hsp1Layout({ children }: { children: React.ReactNode }) {
  syncEscalations();
  const user = await currentUser();
  const home = repo.homeFacility();
  const offset = clockOffset();
  const patients = new Map(repo.patients().map((p) => [p.id, p]));
  const facilities = new Map(repo.directory().map((f) => [f.id, f]));
  const demoRequests = repo.allRequests().map((r) => ({
    id: r.id,
    code: r.code,
    status: r.status,
    token: r.token,
    patient: patientShort(patients.get(r.patientId)!),
    facility: facilities.get(r.facilityId)?.shortName ?? "",
  }));

  return (
    <ClockProvider offset={offset}>
      <header className="sticky top-0 z-30 bg-brand-800 text-white shadow-sm">
        <div className="mx-auto flex h-14 max-w-7xl items-center gap-1.5 px-3 sm:gap-3 sm:px-6">
          <Link href="/" className="flex items-center gap-3" aria-label="Serona home">
            <Logo light compact />
          </Link>
          <span className="hidden whitespace-nowrap border-l border-white/15 pl-3 text-sm text-brand-100/80 xl:block">
            {home.shortName} · {user.unit}
          </span>
          <div className="flex-1 sm:ml-2">
            <NavLinks />
          </div>
          <HeaderSearch />
          <Link
            href="/requests/new"
            className="inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-sun-400 px-3 text-sm font-semibold text-brand-900 shadow-sm transition duration-150 hover:bg-sun-500 active:scale-[0.97]"
          >
            <Plus className="size-4" aria-hidden />
            <span className="hidden sm:inline">New request</span>
          </Link>
          <NotificationBell items={repo.notificationsFor(user.id, 12)} unread={repo.unreadCount(user.id)} serverNow={now()} />
          <RoleSwitcher users={repo.users()} current={user} />
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 pb-24 pt-6 sm:px-6">
        <PageTransition>{children}</PageTransition>
      </main>
      <DemoControls
        requests={demoRequests}
        offset={offset}
        serverNow={now()}
        windows={escalationSettings()}
        failArmed={getSetting("failNextSend", "0") === "1"}
      />
    </ClockProvider>
  );
}
