"use client";

import {
  useRef,
  type CSSProperties,
  type ReactNode,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { gsap } from "gsap";
import { useGSAP } from "@gsap/react";

gsap.registerPlugin(useGSAP);

/**
 * Perspective tilt on project cards.
 * Skips tilt updates while the pointer is over `[data-preview-frame]` so
 * wheel/trackpad scrubbing of the live screenshot stays reliable.
 */
export default function ProjectCardTilt({
  children,
  className = "",
  maxTilt = 6,
}: {
  children: ReactNode;
  className?: string;
  /** Degrees of max rotate on each axis. */
  maxTilt?: number;
}) {
  const shellRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const glowRef = useRef<HTMLDivElement>(null);
  const reducedRef = useRef(false);
  const overPreviewRef = useRef(false);

  useGSAP(
    () => {
      reducedRef.current =
        window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
        window.matchMedia("(hover: none)").matches;

      const inner = innerRef.current;
      if (!inner || reducedRef.current) return;

      gsap.set(inner, {
        transformPerspective: 900,
        transformStyle: "preserve-3d",
      });
    },
    { scope: shellRef },
  );

  const reset = () => {
    const inner = innerRef.current;
    const glow = glowRef.current;
    if (!inner) return;
    gsap.to(inner, {
      rotateX: 0,
      rotateY: 0,
      y: 0,
      duration: 0.7,
      ease: "power3.out",
    });
    if (glow) {
      gsap.to(glow, { autoAlpha: 0, duration: 0.4 });
    }
  };

  const onMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (reducedRef.current) return;
    const shell = shellRef.current;
    const inner = innerRef.current;
    if (!shell || !inner) return;

    const target = e.target as HTMLElement | null;
    overPreviewRef.current = Boolean(
      target?.closest?.("[data-preview-frame]"),
    );
    // Soften tilt while scrubbing the preview so wheel focus stays clear.
    const damp = overPreviewRef.current ? 0.35 : 1;

    const rect = shell.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    const rotY = (px - 0.5) * maxTilt * 2 * damp;
    const rotX = (0.5 - py) * maxTilt * 2 * damp;

    gsap.to(inner, {
      rotateX: rotX,
      rotateY: rotY,
      y: -2 * damp,
      duration: 0.45,
      ease: "power3.out",
      overwrite: "auto",
    });

    const glow = glowRef.current;
    if (glow) {
      gsap.to(glow, {
        autoAlpha: overPreviewRef.current ? 0.35 : 0.7,
        duration: 0.3,
        overwrite: "auto",
      });
      glow.style.setProperty("--mx", `${px * 100}%`);
      glow.style.setProperty("--my", `${py * 100}%`);
    }
  };

  return (
    <div
      ref={shellRef}
      className={`relative ${className}`}
      style={{ perspective: 1100 } as CSSProperties}
      onPointerMove={onMove}
      onPointerLeave={reset}
    >
      <div
        ref={glowRef}
        aria-hidden
        className="pointer-events-none absolute inset-0 z-2 rounded-[inherit] opacity-0"
        style={{
          background:
            "radial-gradient(420px circle at var(--mx, 50%) var(--my, 50%), color-mix(in oklab, var(--brand-500) 28%, transparent), transparent 55%)",
        }}
      />
      <div ref={innerRef} className="relative will-change-transform">
        {children}
      </div>
    </div>
  );
}
