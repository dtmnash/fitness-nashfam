"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarCheck2, Dumbbell, LayoutList, Settings } from "lucide-react";
import type { ReactNode } from "react";

interface AppShellProps {
  userName: string;
  userEmail: string;
  isDemo: boolean;
  children: ReactNode;
}

const NAV_ITEMS = [
  { href: "/", label: "Today", icon: CalendarCheck2 },
  { href: "/templates", label: "Templates", icon: LayoutList },
  { href: "/settings", label: "Settings", icon: Settings },
] as const;

export function AppShell({
  userName,
  userEmail,
  isDemo,
  children,
}: AppShellProps) {
  const pathname = usePathname();

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] pb-24 md:pb-10">
      {isDemo && (
        <div className="border-b border-amber-500/30 bg-amber-500/10 px-4 py-1.5 text-center text-xs font-medium text-amber-700 dark:text-amber-300">
          Preview Demo Mode — in-memory sample workspace (Production enforces
          Google Auth + email allowlist)
        </div>
      )}

      <header className="sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)]/90 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-4xl items-center justify-between px-4">
          <Link
            href="/"
            className="flex items-center gap-2 font-semibold tracking-tight"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
              <Dumbbell className="h-4 w-4" />
            </span>
            <span className="text-base">NashFam Fitness</span>
          </Link>

          <nav className="hidden items-center gap-1 md:flex">
            {NAV_ITEMS.map((item) => {
              const active =
                item.href === "/"
                  ? pathname === "/" || pathname.startsWith("/workout/")
                  : pathname.startsWith(item.href);
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex min-h-10 items-center gap-2 rounded-lg px-3.5 text-sm font-medium transition-colors ${
                    active
                      ? "bg-[var(--bg-elevated)] text-emerald-600 dark:text-emerald-400"
                      : "text-[var(--text-muted)] hover:bg-[var(--bg-elevated)]/60 hover:text-[var(--text-primary)]"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
            <span className="hidden sm:inline max-w-[180px] truncate" title={userEmail}>
              {userName}
            </span>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-4 sm:py-6">{children}</main>

      <nav
        aria-label="Primary navigation"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--border-subtle)] bg-[var(--bg-card)]/95 backdrop-blur md:hidden pb-[env(safe-area-inset-bottom)]"
      >
        <div className="mx-auto grid max-w-lg grid-cols-3">
          {NAV_ITEMS.map((item) => {
            const active =
              item.href === "/"
                ? pathname === "/" || pathname.startsWith("/workout/")
                : pathname.startsWith(item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex min-h-[54px] flex-col items-center justify-center gap-1 text-xs font-medium transition-colors ${
                  active
                    ? "text-emerald-600 dark:text-emerald-400"
                    : "text-[var(--text-muted)]"
                }`}
              >
                <Icon className="h-5 w-5" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
