import Link from "next/link";
import { Logo } from "@/components/Logo";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-canvas px-6 text-center">
      <Logo />
      <h1 className="text-xl font-semibold text-slate-900">That page doesn&apos;t exist</h1>
      <p className="max-w-sm text-sm text-slate-500">It may belong to demo data that was reset. Head back to the requests dashboard.</p>
      <Link href="/" className="inline-flex h-10 items-center rounded-lg bg-brand-600 px-4 text-sm font-medium text-white hover:bg-brand-700">
        Back to requests
      </Link>
    </div>
  );
}
