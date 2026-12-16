"use client";

import Link from "next/link";
import { useAuth } from "@/components/AuthProvider";
import { googleLoginUrl } from "@/lib/auth";

export function SiteHeader() {
  const { user, loading, logout, label } = useAuth();

  return (
    <header className="relative z-20 border-b border-line/60 bg-ink/70 backdrop-blur-md">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <Link
          href="/"
          className="font-display text-lg font-bold tracking-tight text-lime sm:text-xl"
        >
          TIC-TAC-TOE
        </Link>
        <nav className="flex items-center gap-3 text-sm text-fog/90">
          <Link href="/play/ai" className="hover:text-lime">
            vs AI
          </Link>
          <Link href="/play/online" className="hover:text-lime">
            Online
          </Link>
          <Link href="/play/ai-channel" className="hidden hover:text-lime sm:inline">
            AI Channel
          </Link>
          <Link href="/friends" className="hover:text-lime">
            Friends
          </Link>
          {loading ? null : user ? (
            <div className="flex items-center gap-2">
              <span className="hidden max-w-[8rem] truncate font-mono text-xs text-mute sm:inline">
                {label}
              </span>
              <button
                type="button"
                onClick={() => void logout()}
                className="rounded-full border border-line px-3 py-1 text-xs hover:border-lime hover:text-lime"
              >
                Log out
              </button>
            </div>
          ) : (
            <a
              href={googleLoginUrl("tictactoe")}
              className="rounded-full bg-lime px-3 py-1.5 text-xs font-semibold text-ink"
            >
              Sign in
            </a>
          )}
        </nav>
      </div>
    </header>
  );
}
