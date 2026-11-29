"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { duration } from "@/lib/format";

const ClockContext = createContext(0);

/** Shares the demo clock offset so live counters match server-side time after a fast-forward. */
export function ClockProvider({ offset, children }: { offset: number; children: React.ReactNode }) {
  return <ClockContext.Provider value={offset}>{children}</ClockContext.Provider>;
}

export function useDemoNow(intervalMs = 15_000) {
  const offset = useContext(ClockContext);
  const [t, setT] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setT(Date.now() + offset);
    tick();
    const id = setInterval(tick, intervalMs);
    return () => clearInterval(id);
  }, [offset, intervalMs]);
  return t;
}

/** Live "Xh Ym" since a moment. Renders the server-computed value until hydrated. */
export function Elapsed({ since, initialNow, className }: { since: number; initialNow: number; className?: string }) {
  const t = useDemoNow();
  return (
    <span className={className} suppressHydrationWarning>
      {duration((t ?? initialNow) - since)}
    </span>
  );
}
