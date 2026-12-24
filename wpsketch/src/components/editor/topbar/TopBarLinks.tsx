"use client";

import { useTheme } from "@/components/ThemeProvider";
import { Icon } from "../icons";

const site = (process.env.NEXT_PUBLIC_WPSEEMOL_URL || "https://www.wpseemol.site").replace(/\/+$/, "");

const LINKS = [
  { label: "About", href: `${site}/about` },
  { label: "Report a bug", href: `${site}/contact` },
  { label: "Tools", href: `${site}/tools` },
  { label: "Projects", href: `${site}/projects` },
];

/** Right side of the menu bar: site links + theme switch. */
export function TopBarLinks() {
  const { theme, toggleTheme } = useTheme();
  const next = theme === "dark" ? "Light theme" : "Dark theme";
  return (
    <div className="ml-auto hidden items-center md:flex">
      {LINKS.map((l) => (
        <a key={l.label} href={l.href} target="_blank" rel="noreferrer" className="flex h-5.75 items-center px-1.5 hover:bg-pp-raise">
          {l.label}
        </a>
      ))}
      <button
        type="button"
        onClick={toggleTheme}
        className="ml-1 grid h-6.5 w-6.5 place-items-center hover:bg-pp-raise"
        aria-label={next}
        title={next}
      >
        <Icon name={theme === "dark" ? "sun" : "moon"} size={16} />
      </button>
    </div>
  );
}
