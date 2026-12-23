"use client";

import { useEffect, type ReactNode } from "react";
import { createPortal } from "react-dom";

type Props = {
    title: string;
    onClose: () => void;
    children: ReactNode;
};

/** Bottom sheet on phones, centered dialog from `sm` up. Render only while open. */
export function Sheet({ title, onClose, children }: Props) {
    useEffect(() => {
        const prev = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        const onKey = (e: KeyboardEvent) => {
            if (e.key === "Escape") onClose();
        };
        window.addEventListener("keydown", onKey);
        return () => {
            document.body.style.overflow = prev;
            window.removeEventListener("keydown", onKey);
        };
    }, [onClose]);

    return createPortal(
        <div className="fixed inset-0 z-1200 flex items-end justify-center sm:items-center sm:p-6">
            <button
                type="button"
                aria-label="Close"
                onClick={onClose}
                className="sheet-fade absolute inset-0 bg-black/60"
            />
            <div
                role="dialog"
                aria-modal="true"
                aria-label={title}
                className="sheet-up relative max-h-[92dvh] w-full overflow-y-auto rounded-t-3xl border border-line bg-elev px-4 pt-3 pb-[calc(1rem+env(safe-area-inset-bottom))] shadow-2xl sm:max-w-md sm:rounded-3xl sm:p-6"
            >
                <div aria-hidden className="mx-auto mb-3 h-1 w-10 rounded-full bg-line sm:hidden" />
                <div className="mb-4 flex items-center justify-between gap-3">
                    <h2 className="font-display text-xl text-body">{title}</h2>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Close"
                        className="grid h-9 w-9 place-items-center rounded-full border border-line text-muted hover:text-body"
                    >
                        <svg viewBox="0 0 24 24" width={18} height={18} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden>
                            <path d="M6 6l12 12M18 6 6 18" />
                        </svg>
                    </button>
                </div>
                {children}
            </div>
        </div>,
        document.body,
    );
}
