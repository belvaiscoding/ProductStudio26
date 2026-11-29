import { Lock } from "lucide-react";
import { Logo } from "@/components/Logo";

export default function SecureLinkLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-canvas">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-14 max-w-4xl items-center justify-between px-4 sm:px-6">
          <Logo />
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 ring-1 ring-emerald-200">
            <Lock className="size-3" /> Secure link · encrypted
          </span>
        </div>
      </header>
      <main className="mx-auto max-w-4xl px-4 py-6 sm:px-6 sm:py-8">{children}</main>
      <footer className="pb-10 text-center text-xs text-slate-400">Serona demo · fake patient data · no account needed to respond</footer>
    </div>
  );
}
