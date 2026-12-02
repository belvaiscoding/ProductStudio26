import Link from "next/link";
import { Aurora } from "@/components/Aurora";
import { Logo } from "@/components/Logo";
import { FrostPanel } from "@/components/ui";

export default function NotFound() {
  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden px-6 text-center">
      <Aurora reveal className="absolute inset-0" />
      <FrostPanel className="relative z-10 max-w-md px-8 py-10">
        <Logo />
        <h1 className="mt-6 font-display text-3xl text-violet">That page doesn&apos;t exist</h1>
        <p className="mt-2 font-statement text-sm text-ink">The link may be old, or the record may have been removed. Head back to the requests dashboard.</p>
        <Link
          href="/requests"
          className="pressable mt-6 inline-flex h-10 items-center justify-center gap-2 rounded-control bg-violet-solid px-4 text-sm font-medium text-on-solid hover:opacity-90"
        >
          Back to requests
        </Link>
      </FrostPanel>
    </div>
  );
}
