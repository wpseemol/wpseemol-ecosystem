"use client";

import { useEditorStore } from "@/store/useEditorStore";

export function DocumentTabs() {
  const documents = useEditorStore((s) => s.documents);
  const activeId = useEditorStore((s) => s.activeDocumentId);
  const setActive = useEditorStore((s) => s.setActiveDocument);
  const close = useEditorStore((s) => s.closeDocument);

  if (!documents.length) return null;

  return (
    <div className="flex h-8 shrink-0 items-end gap-0.5 overflow-x-auto border-b border-line bg-ink px-1">
      {documents.map((doc) => {
        const active = doc.id === activeId;
        return (
          <div
            key={doc.id}
            className={`group flex max-w-[200px] items-center gap-1 rounded-t-md border border-b-0 px-2 py-1 text-xs ${
              active
                ? "border-line bg-elev text-body"
                : "border-transparent bg-transparent text-muted hover:bg-surface"
            }`}
          >
            <button
              type="button"
              className="truncate"
              onClick={() => setActive(doc.id)}
            >
              {doc.name}
              {doc.dirty ? " •" : ""}
            </button>
            <button
              type="button"
              className="rounded px-1 opacity-60 hover:bg-surface hover:opacity-100"
              onClick={() => close(doc.id)}
              aria-label={`Close ${doc.name}`}
            >
              ×
            </button>
          </div>
        );
      })}
    </div>
  );
}
