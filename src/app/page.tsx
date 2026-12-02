import Link from "next/link";
import { ArrowRight } from "lucide-react";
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
          <p className="mt-4 max-w-md font-statement text-base text-ink sm:text-lg">
            Mercy Ridge staff sign in on the right. If another hospital sent you a request, use the link in your email.
          </p>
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
