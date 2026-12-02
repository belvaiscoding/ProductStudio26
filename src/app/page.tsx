import Link from "next/link";
import { ArrowRight, Building2, Lock, ShieldCheck } from "lucide-react";
import { Aurora } from "@/components/Aurora";
import { Logo } from "@/components/Logo";
import { EnterAs } from "@/components/shell/EnterAs";
import { FrostPanel } from "@/components/ui";
import * as repo from "@/lib/repo";
import { currentUser } from "@/lib/session";

/**
 * Home and staff sign-in. Staff pick their account to open the portal; hospital SSO plugs in here.
 */
export default async function HomePage() {
  const users = repo.users();
  const current = await currentUser();
  const home = repo.homeFacility();

  return (
    <div className="relative min-h-screen overflow-hidden bg-mist">
      <Aurora reveal className="pointer-events-none fixed inset-0 opacity-95" />

      <header className="relative z-10">
        <div className="frost-panel border-x-0 border-t-0">
          <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4 sm:px-6">
            <Logo />
            <Link
              href="/requests"
              className="pressable inline-flex h-8 items-center gap-2 rounded-control border border-frost-line bg-surface px-3 text-sm font-medium text-ink hover:bg-muted-wash"
            >
              Open portal <ArrowRight className="size-3.5" />
            </Link>
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto grid max-w-5xl gap-8 px-4 py-10 sm:px-6 sm:py-14 lg:grid-cols-[1.1fr_0.9fr] lg:items-start">
        <FrostPanel className="px-6 py-8 sm:px-8 sm:py-10">
          <p className="text-label">Serona · Mercy Ridge Medical Center</p>
          <h1 className="mt-3 font-display text-[28px] leading-tight text-violet sm:text-[44px]">Outside records, without the fax.</h1>
          <p className="mt-3 max-w-xl font-statement text-base text-ink sm:text-lg">
            {home.name} asks other hospitals for patient records over a secure link, then tracks, reviews and files what comes back. No fax machine involved.
          </p>
          <ul className="mt-6 space-y-3 text-sm text-ink">
            <li className="flex gap-2.5">
              <Building2 className="mt-0.5 size-4 shrink-0 text-violet" aria-hidden />
              <span>
                <span className="font-medium">Mercy Ridge staff</span>: choose your account on the right to open your unit.
              </span>
            </li>
            <li className="flex gap-2.5">
              <Lock className="mt-0.5 size-4 shrink-0 text-violet" aria-hidden />
              <span>
                <span className="font-medium">Other hospitals</span>: use the secure link in your email, then sign in or create an account.
              </span>
            </li>
            <li className="flex gap-2.5">
              <ShieldCheck className="mt-0.5 size-4 shrink-0 text-violet" aria-hidden />
              <span>Each person only sees the charts for patients on their care team. You can switch accounts any time from the menu at the top right.</span>
            </li>
          </ul>
        </FrostPanel>

        <FrostPanel className="overflow-hidden">
          <div className="border-b border-frost-line px-5 py-4">
            <p className="text-label">Staff sign-in</p>
            <h2 className="mt-1 font-display text-2xl text-violet">Choose your account</h2>
            <p className="mt-1 text-sm text-ink-muted">
              Last signed in as <span className="font-medium text-ink">{current.name}</span>.
            </p>
          </div>
          <EnterAs users={users} currentId={current.id} />
        </FrostPanel>
      </main>

      <footer className="relative z-10 pb-10 text-center text-xs text-ink-muted">
        Serona · serona.health
      </footer>
    </div>
  );
}
