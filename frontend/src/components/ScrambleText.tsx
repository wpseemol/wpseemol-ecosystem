// components/ScrambleText.tsx
"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";

const GLYPHS = "{}[]<>/\\|$#*+=~^&%";

interface ScrambleTextProps {
    text: string;
    className?: string;
    duration?: number;
    triggerOnHover?: boolean;
}

export default function ScrambleText({
    text,
    className = "",
    duration = 550,
    triggerOnHover = true,
}: ScrambleTextProps) {
    const [display, setDisplay] = useState(text);
    const frame = useRef(0);
    const busy = useRef(false);
    const rootRef = useRef<HTMLSpanElement>(null);

    // Lock width to the real word so glyph swaps can't shrink the hit box
    // and re-fire pointerenter forever under a still cursor.
    useLayoutEffect(() => {
        const el = rootRef.current;
        if (!el) return;
        setDisplay(text);
        const probe = document.createElement("span");
        const cs = getComputedStyle(el);
        probe.style.cssText = [
            "position:absolute",
            "visibility:hidden",
            "pointer-events:none",
            "white-space:nowrap",
            `font:${cs.font}`,
            `letter-spacing:${cs.letterSpacing}`,
            `text-transform:${cs.textTransform}`,
        ].join(";");
        probe.textContent = text;
        document.body.appendChild(probe);
        const w = probe.getBoundingClientRect().width;
        probe.remove();
        if (w > 0) el.style.minWidth = `${Math.ceil(w)}px`;
    }, [text]);

    const scramble = useCallback(() => {
        if (typeof window === "undefined") return;
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches)
            return;
        // Ignore re-entry while running — width flicker used to restart forever
        if (busy.current) return;

        busy.current = true;
        cancelAnimationFrame(frame.current);
        const start = performance.now();

        const tick = (now: number) => {
            const t = Math.min((now - start) / duration, 1);
            const settled = t * text.length;

            setDisplay(
                text
                    .split("")
                    .map((ch, i) => {
                        if (ch === " ") return " ";
                        return i < settled
                            ? ch
                            : GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
                    })
                    .join(""),
            );

            if (t < 1) {
                frame.current = requestAnimationFrame(tick);
            } else {
                setDisplay(text);
                busy.current = false;
            }
        };

        frame.current = requestAnimationFrame(tick);
    }, [text, duration]);

    useEffect(() => {
        return () => {
            cancelAnimationFrame(frame.current);
            busy.current = false;
        };
    }, []);

    return (
        <span
            ref={rootRef}
            className={`inline-block cursor-default select-none tabular-nums ${className}`}
            onPointerEnter={triggerOnHover ? scramble : undefined}
        >
            {/* One copy of the text only. The previous sr-only + aria-hidden
                pair put the same words in the DOM twice, so crawlers read
                headings as "Full-stack Full-stack web developer web developer".
                The scramble is a transient hover effect and settles back to
                the real string, so a single node stays accessible. */}
            <span>{display}</span>
        </span>
    );
}
