"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { formatCoord } from "@/lib/geocode";
import type { Coords } from "@/lib/types";
import { FlairButton } from "./flair-button";

type Props = {
    coords: Coords;
    /** Formatted street address, when the lookup finished. */
    address?: string | null;
    className?: string;
};

function subscribeNoop() {
    return () => {};
}

function useCanNativeShare() {
    return useSyncExternalStore(
        subscribeNoop,
        () => typeof navigator !== "undefined" && "share" in navigator,
        () => false,
    );
}

function useIsTouchDevice() {
    return useSyncExternalStore(
        subscribeNoop,
        () => window.matchMedia("(pointer: coarse)").matches,
        () => false,
    );
}

function mapsLink(coords: Coords) {
    return `https://www.google.com/maps?q=${coords.lat.toFixed(6)},${coords.lng.toFixed(6)}`;
}

/** Plain-language message so the person who gets it knows what the numbers are. */
function buildMessage(coords: Coords, address?: string | null) {
    const lines = [
        "📍 My current location",
        `Latitude: ${formatCoord(coords.lat)}`,
        `Longitude: ${formatCoord(coords.lng)}`,
    ];
    if (address?.trim()) lines.push(`Address: ${address.trim()}`);
    lines.push(`Open in Maps: ${mapsLink(coords)}`);
    return lines.join("\n");
}

const ITEM =
    "flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-[14px] text-body transition-colors hover:bg-surface";

export function ShareLocation({ coords, address, className = "" }: Props) {
    const [open, setOpen] = useState(false);
    const [note, setNote] = useState<string | null>(null);
    const rootRef = useRef<HTMLDivElement>(null);
    const canNativeShare = useCanNativeShare();
    const isTouch = useIsTouchDevice();

    useEffect(() => {
        if (!open) return;
        const onDown = (e: MouseEvent | TouchEvent) => {
            if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
        };
        const onKey = (e: KeyboardEvent) => {
            if (e.key === "Escape") setOpen(false);
        };
        document.addEventListener("mousedown", onDown);
        document.addEventListener("touchstart", onDown);
        document.addEventListener("keydown", onKey);
        return () => {
            document.removeEventListener("mousedown", onDown);
            document.removeEventListener("touchstart", onDown);
            document.removeEventListener("keydown", onKey);
        };
    }, [open]);

    const message = buildMessage(coords, address);
    const url = mapsLink(coords);
    const text = encodeURIComponent(message);

    async function copyMessage(label: string) {
        try {
            await navigator.clipboard.writeText(message);
            setNote(label);
            window.setTimeout(() => setNote(null), 2500);
        } catch {
            setNote(null);
        }
    }

    async function nativeShare() {
        setOpen(false);
        try {
            await navigator.share({
                title: "My current location",
                text: message,
            });
        } catch {
            /* user closed the share sheet */
        }
    }

    const items: { label: string; href: string; icon: string; onClick?: () => void }[] = [
        {
            label: "WhatsApp",
            icon: "💬",
            href: `https://wa.me/?text=${text}`,
        },
        isTouch
            ? {
                  label: "Messenger",
                  icon: "🗨️",
                  href: `fb-messenger://share/?link=${encodeURIComponent(url)}`,
              }
            : {
                  label: "Messenger",
                  icon: "🗨️",
                  // Messenger on desktop can't be pre-filled — copy the message, then paste.
                  href: "https://www.messenger.com/",
                  onClick: () => void copyMessage("Message copied — paste it in Messenger"),
              },
        {
            label: "Message (SMS)",
            icon: "✉️",
            href: `sms:?&body=${text}`,
        },
        {
            label: "Telegram",
            icon: "✈️",
            href: `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(
                message.replace(`\nOpen in Maps: ${url}`, ""),
            )}`,
        },
        {
            label: "Email",
            icon: "📧",
            href: `mailto:?subject=${encodeURIComponent("My current location")}&body=${text}`,
        },
    ];

    return (
        <div ref={rootRef} className={`relative shrink-0 ${className}`}>
            <FlairButton
                type="button"
                variant="ghost"
                onClick={() => setOpen((v) => !v)}
                aria-haspopup="menu"
                aria-expanded={open}
                className="h-11 min-w-[4.5rem] px-3! py-0! font-mono text-2xs! uppercase tracking-[0.14em] sm:h-9 sm:min-w-0 sm:px-2.5!"
            >
                {note ? <span className="text-signal">Copied</span> : <span>Share</span>}
            </FlairButton>

            {open ? (
                <div
                    role="menu"
                    className="absolute right-0 top-full z-30 mt-2 w-60 rounded-xl border border-line bg-elev p-1.5 shadow-xl"
                >
                    <p className="px-3 pt-1.5 pb-1 font-mono text-2xs uppercase tracking-[0.14em] text-muted">
                        Send my location
                    </p>
                    {canNativeShare ? (
                        <button
                            type="button"
                            role="menuitem"
                            onClick={() => void nativeShare()}
                            className={`${ITEM} font-semibold text-brand-ink`}
                        >
                            <span aria-hidden>📲</span>
                            Share to any app / contact…
                        </button>
                    ) : null}
                    {items.map((it) => (
                        <a
                            key={it.label}
                            role="menuitem"
                            href={it.href}
                            target={it.href.startsWith("http") ? "_blank" : undefined}
                            rel="noopener noreferrer"
                            onClick={() => {
                                it.onClick?.();
                                setOpen(false);
                            }}
                            className={ITEM}
                        >
                            <span aria-hidden>{it.icon}</span>
                            {it.label}
                        </a>
                    ))}
                    <p className="px-3 pt-1.5 pb-1 text-[12px] leading-snug text-muted">
                        Your app opens with the message ready — pick a contact there.
                    </p>
                </div>
            ) : null}

            {note ? (
                <p
                    role="status"
                    className="absolute right-0 top-full z-30 mt-2 w-max max-w-64 rounded-lg border border-line bg-elev px-3 py-2 text-[13px] text-body shadow-lg"
                >
                    {note}
                </p>
            ) : null}
        </div>
    );
}
