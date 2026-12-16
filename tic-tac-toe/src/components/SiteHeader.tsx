"use client";

import Link from "next/link";
import { useAuth } from "@/components/AuthProvider";
import { FlairButton } from "@/components/FlairButton";
import { ThemeToggle } from "@/components/ThemeToggle";
import { googleLoginUrl } from "@/lib/auth";

const portfolioUrl = (
  process.env.NEXT_PUBLIC_WPSEEMOL_URL || "https://www.wpseemol.site"
).replace(/\/+$/, "");

export function SiteHeader() {
  const { user, loading, logout, label } = useAuth();

  return (
    <header className="relative z-20 border-b border-line bg-ink/80 backdrop-blur-md">
      <div className="shell flex items-center justify-between gap-4 px-4 py-3 sm:px-6 xl:px-10">
        <Link href="/" className="min-w-0">
          <p className="font-mono text-2xs uppercase tracking-[0.16em] text-muted">
            wpSeemol
          </p>
          <span className="block truncate font-display text-base leading-none text-body sm:text-xl">
            TIC-TAC-TOE
          </span>
        </Link>
        <nav className="flex items-center gap-2 text-sm text-body sm:gap-3">
          <Link
            href="/play/ai"
            className="hidden text-muted transition-colors hover:text-brand-ink sm:inline"
          >
            vs AI
          </Link>
          <Link
            href="/play/online"
            className="hidden text-muted transition-colors hover:text-brand-ink sm:inline"
          >
            Online
          </Link>
          <Link
            href="/play/ai-channel"
            className="hidden text-muted transition-colors hover:text-brand-ink md:inline"
          >
            AI Channel
          </Link>
          <Link
            href="/friends"
            className="hidden text-muted transition-colors hover:text-brand-ink sm:inline"
          >
            Friends
          </Link>
          <a
            href={portfolioUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-10 items-center rounded-xl border border-line bg-elev px-2.5 font-mono text-2xs uppercase tracking-[0.12em] text-muted transition-colors hover:text-brand-ink sm:px-3"
          >
            Site
          </a>
          <ThemeToggle />
          {loading ? null : user ? (
            <div className="flex items-center gap-2">
              <span className="hidden max-w-[8rem] truncate font-mono text-2xs text-muted sm:inline">
                {label}
              </span>
              <FlairButton
                variant="ghost"
                className="px-3! py-1.5! text-xs!"
                onClick={() => void logout()}
              >
                Log out
              </FlairButton>
            </div>
          ) : (
            <FlairButton
              href={googleLoginUrl("tictactoe")}
              variant="primary"
              className="px-3! py-1.5! text-xs!"
            >
              Sign in
            </FlairButton>
          )}
        </nav>
      </div>
    </header>
  );
}
