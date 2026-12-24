"use client";

import { useEffect, useRef, useState } from "react";
import { Logo } from "@/components/Logo";
import { toggleFullscreen } from "@/lib/editor-ops";
import { useEditorStore } from "@/store/useEditorStore";
import { Icon } from "./icons";
import { MenuDropdown, useEditorMenus, type MenuKey } from "./menu";
import { AccountMenu } from "./topbar/AccountMenu";
import { CommandSearch } from "./topbar/CommandSearch";
import { TopBarLinks } from "./topbar/TopBarLinks";

type Popup = MenuKey | "account" | "search" | null;

export function TopMenuBar() {
  const [open, setOpen] = useState<Popup>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const menus = useEditorMenus();
  const setScreen = useEditorStore((s) => s.setScreen);
  const close = () => setOpen(null);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (!barRef.current?.contains(e.target as Node)) setOpen(null);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(null);
    document.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  const menuOpen = menus.some((m) => m.key === open);

  return (
    <div
      ref={barRef}
      className="relative z-40 flex h-8.25 shrink-0 items-center border-b border-line bg-pp-app px-1 text-[13px] text-pp-text select-none"
    >
      <button
        type="button"
        onClick={() => setScreen("hub")}
        className="mr-1 grid h-6.5 w-7 place-items-center hover:bg-pp-raise"
        title="wpSketch home"
        aria-label="wpSketch home"
      >
        <Logo className="size-4.5" />
      </button>

      {menus.map((menu) => {
        const isOpen = open === menu.key;
        return (
          <div key={menu.key} className="relative">
            <button
              type="button"
              aria-haspopup="menu"
              aria-expanded={isOpen}
              className={`h-8.25 px-2 transition-colors ${isOpen ? "bg-elev text-body" : "hover:bg-pp-raise"}`}
              onClick={() => setOpen(isOpen ? null : menu.key)}
              onMouseEnter={() => menuOpen && setOpen(menu.key)}
            >
              {menu.key}
            </button>
            {isOpen && <MenuDropdown entries={menu.items} onDone={close} />}
          </div>
        );
      })}

      <span className="ml-2">
        <AccountMenu open={open === "account"} onToggle={() => setOpen(open === "account" ? null : "account")} onClose={close} />
      </span>

      <CommandSearch menus={menus} open={open === "search"} onOpen={() => setOpen("search")} onClose={close} />

      <button
        type="button"
        className="grid h-6.5 w-6.5 place-items-center hover:bg-pp-raise"
        onClick={toggleFullscreen}
        aria-label="Fullscreen"
        title="Fullscreen"
      >
        <Icon name="fullscreen" size={17} strokeWidth={1.8} />
      </button>

      <TopBarLinks />
    </div>
  );
}
