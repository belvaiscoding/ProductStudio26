import Link from "next/link";
import { Plus } from "lucide-react";
import { Aurora } from "@/components/Aurora";
import { ClockProvider } from "@/components/clock";
import { Logo } from "@/components/Logo";
import { DemoControls } from "@/components/shell/DemoControls";
import { HeaderSearch } from "@/components/shell/HeaderSearch";
import { NavLinks } from "@/components/shell/NavLinks";
import { NotificationBell } from "@/components/shell/NotificationBell";
import { PageTransition } from "@/components/shell/PageTransition";
import { RoleSwitcher } from "@/components/shell/RoleSwitcher";
import { getSetting } from "@/lib/db";
import { clockOffset, escalationSettings, now } from "@/lib/clock";
import * as repo from "@/lib/repo";
import { currentUser } from "@/lib/session";
import { currentTheme } from "@/lib/theme";
import { patientShort, syncEscalations } from "@/lib/workflow";

export default async function Hsp1Layout({ children }: { children: React.ReactNode }) {
  syncEscalations();
  const user = await currentUser();
  const theme = await currentTheme();
  const home = repo.homeFacility();
  const offset = clockOffset();
  const patients = new Map(repo.patients().map((p) => [p.id, p]));
  const facilities = new Map(repo.directory().map((f) => [f.id, f]));
  const testTools = process.env.SERONA_DEMO_TOOLS === "1";
  const demoRequests = !testTools ? [] : repo.allRequests().map((r) => ({
    id: r.id,
    code: r.code,
    status: r.status,
    token: r.token,
    patient: patientShort(patients.get(r.patientId)!),
    facility: facilities.get(r.facilityId)?.shortName ?? "",
  }));

  return (
    <ClockProvider offset={offset}>
      <header className="sticky top-0 z-40 border-b border-frost-line">
        {/* Aurora clipped here so dropdowns (role switcher, bell) are not cut off */}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-14 overflow-hidden" aria-hidden>
          <Aurora band className="opacity-90" />
        </div>
        <div className="frost-panel relative border-0 border-b-0 bg-[color:var(--color-frost)]">
          <div className="mx-auto flex h-14 max-w-7xl items-center gap-1.5 px-3 sm:gap-3 sm:px-6">
            <Link href="/requests" className="flex shrink-0 items-center gap-3" aria-label="Serona requests">
              <Logo compact />
            </Link>
            <span className="text-label hidden whitespace-nowrap border-l border-frost-line pl-3 xl:block">
              {home.shortName} · {user.unit}
            </span>
            <div className="min-w-0 flex-1 sm:ml-2">
              <NavLinks />
            </div>
            <HeaderSearch />
            <Link href="/requests/new" className="pressable inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-control bg-violet-solid px-3 text-sm font-semibold text-on-solid transition-[transform,opacity] duration-[var(--dur-1)] hover:opacity-90">
              <Plus className="size-4" aria-hidden />
              <span className="hidden sm:inline">New request</span>
            </Link>
            <NotificationBell items={repo.notificationsFor(user.id, 12)} unread={repo.unreadCount(user.id)} serverNow={now()} />
            <RoleSwitcher users={repo.users()} current={user} theme={theme} />
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 pb-24 pt-6 sm:px-6">
        <PageTransition>{children}</PageTransition>
      </main>
      {testTools && (
        <DemoControls
          requests={demoRequests}
          offset={offset}
          serverNow={now()}
          windows={escalationSettings()}
          failArmed={getSetting("failNextSend", "0") === "1"}
        />
      )}
    </ClockProvider>
  );
}
