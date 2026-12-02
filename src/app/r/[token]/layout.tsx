import { Lock } from "lucide-react";
import { Aurora } from "@/components/Aurora";
import { Logo } from "@/components/Logo";

export default function SecureLinkLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative min-h-screen overflow-hidden bg-mist">
      <Aurora reveal className="pointer-events-none fixed inset-0 opacity-90" />
      <header className="relative z-10">
        <div className="frost-panel mx-auto mt-0 border-x-0 border-t-0">
          <div className="mx-auto flex h-14 max-w-4xl items-center justify-between px-4 sm:px-6">
            <Logo />
            <span className="inline-flex items-center gap-1.5 rounded-full bg-filed-wash px-2.5 py-1 text-xs font-medium text-filed ring-1 ring-filed/30">
              <Lock className="size-3" aria-hidden /> Secure link · encrypted
            </span>
          </div>
        </div>
      </header>
      <main className="relative z-10 mx-auto max-w-4xl px-4 py-6 sm:px-6 sm:py-10">{children}</main>
      <footer className="relative z-10 pb-10 text-center text-xs text-ink-muted">Serona demo · fake patient data · no account needed to respond</footer>
    </div>
  );
}
