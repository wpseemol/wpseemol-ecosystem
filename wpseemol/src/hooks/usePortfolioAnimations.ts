"use client";

import { useRef, type RefObject } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";

gsap.registerPlugin(ScrollTrigger, useGSAP);

const prefersReduced = () =>
  typeof window !== "undefined" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Projects-page header entrance + scroll progress bar.
 * Card reveals live in WorkingProjects so pager flips re-bind cleanly.
 */
export function useProjectsPageAnimations(
  scope: RefObject<HTMLElement | null>,
) {
  const progressRef = useRef<HTMLSpanElement | null>(null);

  useGSAP(
    () => {
      const root = scope.current;
      if (!root) return;

      if (prefersReduced()) {
        gsap.set(
          root.querySelectorAll(
            "[data-projects-intro] > *, [data-projects-progress]",
          ),
          { clearProps: "all", autoAlpha: 1, y: 0 },
        );
        return;
      }

      const introKids = root.querySelectorAll("[data-projects-intro] > *");
      if (introKids.length) {
        gsap.fromTo(
          introKids,
          { autoAlpha: 0, y: 28 },
          {
            autoAlpha: 1,
            y: 0,
            duration: 0.7,
            stagger: 0.08,
            ease: "power3.out",
            clearProps: "transform",
          },
        );
      }

      const bar = progressRef.current;
      if (bar) {
        gsap.set(bar, { scaleX: 0, transformOrigin: "left center" });
        ScrollTrigger.create({
          trigger: root,
          start: "top top",
          end: "bottom bottom",
          onUpdate: (self) => {
            gsap.to(bar, {
              scaleX: self.progress,
              duration: 0.2,
              ease: "none",
              overwrite: "auto",
            });
          },
        });
      }

      const head = root.querySelector("[data-projects-intro]");
      if (head) {
        gsap.to(head, {
          y: -24,
          ease: "none",
          scrollTrigger: {
            trigger: head,
            start: "top top+=88",
            end: "bottom top",
            scrub: 0.55,
          },
        });
      }

      requestAnimationFrame(() => ScrollTrigger.refresh());
    },
    { scope, dependencies: [], revertOnUpdate: true },
  );

  return { progressRef };
}

/** Scroll-reveal for project cards — call from the grid that owns them. */
export function useProjectCardsReveal(
  scope: RefObject<HTMLElement | null>,
  deps: unknown[] = [],
) {
  useGSAP(
    () => {
      const root = scope.current;
      if (!root) return;

      const cards = gsap.utils.toArray<HTMLElement>(
        root.querySelectorAll("[data-project-card]"),
      );
      if (!cards.length) return;

      if (prefersReduced()) {
        gsap.set(cards, { clearProps: "all", autoAlpha: 1, y: 0 });
        return;
      }

      cards.forEach((card, i) => {
        gsap.fromTo(
          card,
          { autoAlpha: 0, y: 48 },
          {
            autoAlpha: 1,
            y: 0,
            duration: 0.85,
            ease: "power3.out",
            delay: 0.04 * (i % 2),
            scrollTrigger: {
              trigger: card,
              start: "top 85%",
              once: true,
            },
            clearProps: "transform",
          },
        );
      });

      requestAnimationFrame(() => ScrollTrigger.refresh());
    },
    { scope, dependencies: deps, revertOnUpdate: true },
  );
}
