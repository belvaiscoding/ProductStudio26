"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import clsx from "clsx";
import { Inbox, LayoutDashboard, Users } from "lucide-react";

const LINKS = [
  { href: "/requests", label: "Requests", icon: LayoutDashboard, match: (p: string) => p === "/requests" || p.startsWith("/requests/") },
  { href: "/patients", label: "Patients", icon: Users, match: (p: string) => p.startsWith("/patients") },
  { href: "/inbox", label: "Mock inbox", icon: Inbox, match: (p: string) => p.startsWith("/inbox") },
];

export function NavLinks() {
  const pathname = usePathname();
  return (
    <nav className="flex items-center gap-1">
      {LINKS.map(({ href, label, icon: Icon, match }) => {
        const active = match(pathname);
        return (
          <Link
            key={href}
            href={href}
            className={clsx(
              "relative inline-flex h-9 items-center gap-2 whitespace-nowrap rounded-control px-2.5 text-sm font-medium transition-colors sm:px-3",
              active ? "text-violet" : "text-ink-muted hover:bg-muted-wash hover:text-ink",
            )}
          >
            <Icon className="size-4" aria-hidden />
            <span className="hidden md:inline">{label}</span>
            {active && <span className="absolute inset-x-2 -bottom-px h-0.5 bg-violet" aria-hidden />}
          </Link>
        );
      })}
    </nav>
  );
}
