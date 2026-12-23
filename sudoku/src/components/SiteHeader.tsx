"use client";

import Link from "next/link";
import { useTheme } from "@/components/ThemeProvider";

const wpseemolUrl = (
  process.env.NEXT_PUBLIC_WPSEEMOL_URL || "https://www.wpseemol.site"
).replace(/\/+$/, "");

type Props = {
  me?: { id: string; displayName: string } | null;
};

export function SiteHeader({ me }: Props) {
  const { theme, toggleTheme } = useTheme();

  return (
    <header className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <Link href="/" className="font-mono text-sm font-semibold text-brand-ink">
          › _sudoku
        </Link>
        <Link href="/play" className="font-mono text-xs text-muted hover:text-brand-ink">
          play
        </Link>
        <a href={wpseemolUrl} className="font-mono text-xs text-muted hover:text-brand-ink">
          wpseemol
        </a>
        <a
          href={`${wpseemolUrl}/tools`}
          className="font-mono text-xs text-muted hover:text-brand-ink"
        >
          tools
        </a>
      </div>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={toggleTheme}
          className="rounded-full border border-line px-3 py-1.5 text-xs text-muted hover:text-body"
        >
          {theme === "dark" ? "Light" : "Dark"}
        </button>
        {me ? (
          <Link
            href={`/profile/${me.id}`}
            className="rounded-full border border-line px-3 py-1.5 text-xs font-semibold text-body hover:border-brand"
          >
            {me.displayName}
          </Link>
        ) : null}
      </div>
    </header>
  );
}
