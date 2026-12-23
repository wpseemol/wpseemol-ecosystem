"use client";

import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { Dialog as DialogPrimitive } from "radix-ui";
import { cn } from "@/lib/utils";

/**
 * Right-side mobile menu drawer (Radix Dialog: focus trap, scroll lock, Escape).
 * Identical in wpseemol / locate / tic-tac-toe — tic-tac-toe is the source of truth.
 */
export function MobileDrawer({
  open,
  onOpenChange,
  title = "Menu",
  brand,
  footer,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title?: string;
  brand?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
}) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay
          className={cn(
            "fixed inset-0 z-1200 bg-black/55 backdrop-blur-sm",
            "data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=closed]:animate-out data-[state=closed]:fade-out-0",
            "duration-300 motion-reduce:animate-none",
          )}
        />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          className={cn(
            "fixed inset-y-0 right-0 z-1200 flex w-[min(22rem,88vw)] flex-col border-l border-line bg-elev shadow-[-24px_0_60px_-20px_rgb(0_0_0/0.45)] outline-none",
            "pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]",
            "data-[state=open]:animate-in data-[state=open]:slide-in-from-right data-[state=open]:duration-400 data-[state=open]:ease-out",
            "data-[state=closed]:animate-out data-[state=closed]:slide-out-to-right data-[state=closed]:duration-250 data-[state=closed]:ease-in",
            "motion-reduce:animate-none",
          )}
        >
          <div className="pointer-events-none absolute -top-24 -right-20 size-64 rounded-full bg-brand-500/15 blur-3xl" aria-hidden />
          <div className="relative flex h-16 shrink-0 items-center justify-between gap-3 border-b border-line px-4">
            <div className="min-w-0">{brand}</div>
            <DialogPrimitive.Title className="sr-only">{title}</DialogPrimitive.Title>
            <DialogPrimitive.Close
              className="group grid size-10 shrink-0 place-items-center rounded-xl border border-line bg-surface text-body transition-colors hover:border-brand-500/50 hover:text-brand-ink"
              aria-label="Close menu"
            >
              <svg
                viewBox="0 0 24 24"
                className="size-5 transition-transform duration-300 group-hover:rotate-90"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                aria-hidden
              >
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </DialogPrimitive.Close>
          </div>
          <nav className="relative flex-1 overflow-y-auto overscroll-contain px-3 py-4" aria-label={title}>
            {children}
          </nav>
          {footer ? <div className="relative shrink-0 border-t border-line p-4">{footer}</div> : null}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

/** Staggered entrance for drawer rows (`index` = position in the list). */
export function drawerItemStyle(index: number): CSSProperties {
  return { animationDelay: `${90 + index * 45}ms` };
}

export const drawerItemClass =
  "animate-in fade-in-0 slide-in-from-right-6 fill-mode-backwards duration-500 ease-out motion-reduce:animate-none";

export function DrawerLink({
  href,
  label,
  hint,
  icon,
  index,
  active,
  external,
  badge,
  onNavigate,
}: {
  href: string;
  label: string;
  hint?: string;
  icon?: ReactNode;
  index: number;
  active?: boolean;
  external?: boolean;
  badge?: ReactNode;
  onNavigate?: () => void;
}) {
  const className = cn(
    drawerItemClass,
    "group flex items-center gap-3 rounded-xl px-3 py-3 text-base font-medium transition-colors",
    active ? "bg-brand-500/10 text-brand-ink" : "text-body hover:bg-surface",
  );
  const inner = (
    <>
      {icon ? (
        <span
          className={cn(
            "grid size-9 shrink-0 place-items-center rounded-lg border border-line bg-surface transition-colors",
            active ? "border-brand-500/40 text-brand-ink" : "text-muted group-hover:text-brand-ink",
          )}
          aria-hidden
        >
          {icon}
        </span>
      ) : null}
      <span className="min-w-0 flex-1">
        <span className="block truncate">{label}</span>
        {hint ? <span className="block truncate text-xs font-normal text-muted">{hint}</span> : null}
      </span>
      {badge}
      <svg
        viewBox="0 0 24 24"
        className="size-4 shrink-0 text-muted transition-transform group-hover:translate-x-0.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden
      >
        {external ? <path d="M7 17 17 7M9 7h8v8" /> : <path d="m9 6 6 6-6 6" />}
      </svg>
    </>
  );

  if (external) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" className={className} style={drawerItemStyle(index)} onClick={onNavigate}>
        {inner}
      </a>
    );
  }
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={className}
      style={drawerItemStyle(index)}
      onClick={onNavigate}
    >
      {inner}
    </Link>
  );
}
