"use client";

import { useEditorStore } from "@/store/useEditorStore";
import { Icon } from "./icons";

export function DocumentTabs() {
  const documents = useEditorStore((s) => s.documents);
  const activeId = useEditorStore((s) => s.activeDocumentId);
  const setActive = useEditorStore((s) => s.setActiveDocument);
  const close = useEditorStore((s) => s.closeDocument);

  return (
    <div className={`${documents.length < 2 ? "hidden md:flex" : "flex"} h-8.5 shrink-0 items-center gap-1 overflow-x-auto border-b border-line bg-pp-deep px-1 text-[13px] scrollbar-none`}>
      {documents.map((doc) => {
        const active = doc.id === activeId;
        return (
          <div
            key={doc.id}
            className={`group flex h-6.5 max-w-55 shrink-0 items-center gap-2 pr-1 pl-2 ${
              active
                ? "bg-pp-app text-pp-text shadow-[inset_0_2px_0_var(--brand-500)]"
                : "text-pp-dim hover:bg-pp-app/60 hover:text-pp-text"
            }`}
          >
            <button type="button" className="truncate" onClick={() => setActive(doc.id)}>
              {doc.name}
              {doc.dirty ? " *" : ""}
            </button>
            <button
              type="button"
              className="grid size-4.5 place-items-center opacity-70 hover:bg-pp-raise hover:opacity-100"
              onClick={() => close(doc.id)}
              aria-label={`Close ${doc.name}`}
            >
              <Icon name="close" size={12} strokeWidth={2} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
