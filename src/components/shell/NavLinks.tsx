"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import clsx from "clsx";
import { Inbox, LayoutDashboard, Users } from "lucide-react";

const LINKS = [
  { href: "/", label: "Requests", icon: LayoutDashboard, match: (p: string) => p === "/" || p.startsWith("/requests") },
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
              "inline-flex h-9 items-center gap-2 whitespace-nowrap rounded-lg px-2.5 text-sm sm:px-3 font-medium transition-colors",
              active ? "bg-white/15 text-white" : "text-brand-100/80 hover:bg-white/10 hover:text-white",
            )}
          >
            <Icon className="size-4" aria-hidden />
            <span className="hidden md:inline">{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
