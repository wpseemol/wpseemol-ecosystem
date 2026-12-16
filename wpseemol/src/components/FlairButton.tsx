"use client";

import Link from "next/link";
import {
  useEffect,
  useRef,
  type ComponentPropsWithoutRef,
  type CSSProperties,
  type ReactNode,
  type RefObject,
} from "react";
import { gsap } from "gsap";

type Variant = "stroke" | "solid" | "primary" | "ghost";

type Common = {
  children: ReactNode;
  className?: string;
  /**
   * Override circular flair fill. Omit to use theme tokens from `:root`
   * (`--button-flair` / `--button-flair-on-brand`) so light + dark stay in sync.
   */
  flairColor?: string;
  variant?: Variant;
};

type AsLink = Common & {
  href: string;
} & Omit<
  ComponentPropsWithoutRef<typeof Link>,
  "href" | "className" | "children"
>;

type AsButton = Common & {
  href?: undefined;
} & Omit<ComponentPropsWithoutRef<"button">, "className" | "children">;

function isExternalHref(href: string) {
  return /^(https?:)?\/\//i.test(href) || href.startsWith("mailto:");
}

/**
 * GSAP-site `button__flair` — circular fill expands from the pointer.
 * Colors live in CSS `:root` / `.dark` so locate can share the same hover style.
 * @see https://codepen.io/GreenSock/pen/MWRPXMr
 */
export default function FlairButton(props: AsLink | AsButton) {
  const {
    children,
    className = "",
    variant = "stroke",
    flairColor,
    ...rest
  } = props;
  const rootRef = useRef<HTMLElement>(null);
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

  const inner = (
    <>
      <span
        ref={flairRef}
        className="button__flair"
        aria-hidden
        style={flairStyle}
      />
      <span className="button__label relative z-1 inline-flex items-center gap-2">
        {children}
      </span>
    </>
  );

  if ("href" in props && props.href) {
    const { href, ...linkRest } = rest as AsLink;
    if (isExternalHref(href)) {
      return (
        <a
          ref={rootRef as RefObject<HTMLAnchorElement>}
          href={href}
          className={classes}
          {...(linkRest as ComponentPropsWithoutRef<"a">)}
        >
          {inner}
        </a>
      );
    }
    return (
      <Link
        ref={rootRef as RefObject<HTMLAnchorElement>}
        href={href}
        className={classes}
        {...linkRest}
      >
        {inner}
      </Link>
    );
  }

  const buttonRest = rest as AsButton;
  return (
    <button
      ref={rootRef as RefObject<HTMLButtonElement>}
      type={buttonRest.type ?? "button"}
      className={classes}
      {...buttonRest}
    >
      {inner}
    </button>
  );
}
