"use client";

import { useAuth } from "@/components/AuthProvider";
import { FlairButton } from "@/components/FlairButton";
import { signInKeepingWork } from "@/lib/sketch-cloud";
import { useEditorStore } from "@/store/useEditorStore";

const btnCls = "h-6.25! rounded-xs! px-2.5! py-0! text-[13px]!";

export function AccountMenu({ open, onToggle, onClose }: { open: boolean; onToggle: () => void; onClose: () => void }) {
  const { user, label, logout } = useAuth();
  const screen = useEditorStore((s) => s.screen);
  const setCloudDialog = useEditorStore((s) => s.setCloudDialog);
  const activeDocument = useEditorStore((s) => s.activeDocument);

  if (!user) {
    return (
      <FlairButton onClick={() => void signInKeepingWork(activeDocument())} variant="primary" className={btnCls}>
        Account
      </FlairButton>
    );
  }

  const items = [
    { label: "Open from Cloud...", action: () => setCloudDialog("open") },
    ...(screen === "editor" ? [{ label: "Save to Cloud...", action: () => setCloudDialog("save") }] : []),
    { label: "Sign out", action: () => void logout() },
  ];

  return (
    <span className="relative">
      <FlairButton onClick={onToggle} variant="primary" className={btnCls} title={label ?? undefined}>
        Account
      </FlairButton>
      {open && (
        <div role="menu" className="absolute top-full left-0 z-50 mt-1 min-w-56 border border-line bg-elev py-1 text-body shadow-2xl">
          <p className="truncate border-b border-line px-3.5 py-1.5 text-xs text-muted">{label}</p>
          {items.map((item) => (
            <button
              key={item.label}
              type="button"
              role="menuitem"
              className="flex h-7.75 w-full items-center px-3.5 text-left text-[13px] text-body hover:bg-brand-600 hover:text-white"
              onClick={() => {
                item.action();
                onClose();
              }}
            >
              {item.label}
            </button>
          ))}
        </div>
      )}
    </span>
  );
}
