"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import clsx from "clsx";

/** Header dropdown. Uses fixed positioning so sticky/overflow parent clips never hide the menu. */
export function Popover({
  trigger,
  children,
  align = "right",
  className,
}: {
  trigger: (open: boolean) => ReactNode;
  children: (close: () => void) => ReactNode;
  align?: "left" | "right";
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number } | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLDivElement>(null);
  const menuId = useId();

  const place = () => {
    const el = triggerRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const panelWidth = panelRef.current?.offsetWidth || 288;
    const width = Math.min(panelWidth, window.innerWidth - 16);
    let left = align === "right" ? r.right - width : r.left;
    left = Math.max(8, Math.min(left, window.innerWidth - width - 8));
    setCoords({ top: r.bottom + 8, left });
  };

  useLayoutEffect(() => {
    if (!open) {
      setCoords(null);
      return;
    }
    place();
  }, [open, align]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (rootRef.current?.contains(t) || panelRef.current?.contains(t)) return;
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    const onReposition = () => place();
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    window.addEventListener("resize", onReposition);
    window.addEventListener("scroll", onReposition, true);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onReposition);
      window.removeEventListener("scroll", onReposition, true);
    };
  }, [open, align]);

  return (
    <div ref={rootRef} className="relative">
      <div ref={triggerRef} onClick={() => setOpen((o) => !o)}>
        {trigger(open)}
      </div>
      {open && (
        <div
          ref={panelRef}
          id={menuId}
          role="menu"
          className={clsx(
            "animate-slide-up fixed z-[80] max-h-[min(70vh,32rem)] overflow-y-auto rounded-panel border border-frost-line bg-surface text-ink shadow-lift",
            !coords && "invisible",
            className,
          )}
          style={coords ? { top: coords.top, left: coords.left } : { top: 0, left: 0 }}
        >
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  );
}
