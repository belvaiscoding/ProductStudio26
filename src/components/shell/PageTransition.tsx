"use client";

import { usePathname } from "next/navigation";

/** Re-mounts on every route change so each screen eases in instead of snapping. Search-param changes don't re-trigger it. */
export function PageTransition({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  return (
    <div key={pathname} className="animate-fade-up">
      {children}
    </div>
  );
}
