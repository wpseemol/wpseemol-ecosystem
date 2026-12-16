"use client";

import {
  useEffect,
  useRef,
  type ButtonHTMLAttributes,
  type CSSProperties,
  type ReactNode,
} from "react";
import { gsap } from "gsap";

type Variant = "stroke" | "solid" | "primary" | "ghost";

type Props = {
  children: ReactNode;
  className?: string;
  /**
   * Override flair fill. Omit to use `:root` / `.dark` tokens
   * (`--button-flair`) — same hover style as wpseemol.
   */
  flairColor?: string;
  variant?: Variant;
} & Omit<ButtonHTMLAttributes<HTMLButtonElement>, "className" | "children">;

/**
 * Same `button__flair` animation as wpseemol (GSAP circle from pointer).
 */
export function FlairButton({
  children,
  className = "",
  variant = "stroke",
  flairColor,
  type = "button",
  ...rest
}: Props) {
  const rootRef = useRef<HTMLButtonElement>(null);
  const flairRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const button = rootRef.current;
    const flair = flairRef.current;
    if (!button || !flair) return;
    if (window.matchMedia("(hover: none)").matches) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const xSet = gsap.quickSetter(flair, "xPercent");
    const ySet = gsap.quickSetter(flair, "yPercent");

    const getXY = (e: MouseEvent) => {
      const { left, top, width, height } = button.getBoundingClientRect();
      const x = gsap.utils.clamp(
        0,
        100,
        gsap.utils.mapRange(0, width, 0, 100, e.clientX - left),
      );
      const y = gsap.utils.clamp(
        0,
        100,
        gsap.utils.mapRange(0, height, 0, 100, e.clientY - top),
      );
      return { x, y };
    };

    const onEnter = (e: MouseEvent) => {
      const { x, y } = getXY(e);
      xSet(x);
      ySet(y);
      gsap.to(flair, { scale: 1, duration: 0.4, ease: "power2.out" });
    };

    const onLeave = (e: MouseEvent) => {
      const { x, y } = getXY(e);
      gsap.killTweensOf(flair);
      gsap.to(flair, {
        xPercent: x > 90 ? x + 20 : x < 10 ? x - 20 : x,
        yPercent: y > 90 ? y + 20 : y < 10 ? y - 20 : y,
        scale: 0,
        duration: 0.3,
        ease: "power2.out",
      });
    };

    const onMove = (e: MouseEvent) => {
      const { x, y } = getXY(e);
      gsap.to(flair, {
        xPercent: x,
        yPercent: y,
        duration: 0.4,
        ease: "power2",
      });
    };

    button.addEventListener("mouseenter", onEnter);
    button.addEventListener("mouseleave", onLeave);
    button.addEventListener("mousemove", onMove);

    return () => {
      button.removeEventListener("mouseenter", onEnter);
      button.removeEventListener("mouseleave", onLeave);
      button.removeEventListener("mousemove", onMove);
      gsap.killTweensOf(flair);
    };
  }, []);

  const classes = ["button", `button--${variant}`, className]
    .filter(Boolean)
    .join(" ");

  const flairStyle = flairColor
    ? ({ ["--flair-fill" as string]: flairColor } as CSSProperties)
    : undefined;

  return (
    <button ref={rootRef} type={type} className={classes} {...rest}>
      <span
        ref={flairRef}
        className="button__flair"
        aria-hidden
        style={flairStyle}
      />
      <span className="button__label relative z-1 inline-flex items-center gap-2">
        {children}
      </span>
    </button>
  );
}
