"use client";

import { useEffect, useRef } from "react";
import { gsap } from "gsap";
import { introDone } from "@/lib/intro";

/**
 * Solo hero atmosphere: cascading `01 10` binary rain.
 * Single solid ink color — no glow blooms or dual-tone gradients.
 */

type Cell = {
  bit: 0 | 1;
  glow: number;
};

type Column = {
  x: number;
  y: number;
  carry: number;
  speed: number;
  font: number;
  cells: Cell[];
  phase: number;
  pattern: 0 | 1;
};

function readCssRgb(name: string, fallback: string) {
  const raw = getComputedStyle(document.documentElement)
    .getPropertyValue(name)
    .trim();
  const value = raw || fallback;
  return value.includes(",") ? value : value.replace(/\s+/g, ", ");
}

function rgba(channels: string, alpha: number) {
  return `rgba(${channels}, ${alpha})`;
}

function nextBit(pattern: 0 | 1, index: number): 0 | 1 {
  if (Math.random() < 0.03) return Math.random() < 0.5 ? 0 : 1;
  return ((index + pattern) % 2 === 0 ? 0 : 1) as 0 | 1;
}

export default function HeroRainAtmosphere() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const root = rootRef.current;
    if (!canvas || !root) return;

    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    if (reduced) return;

    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let w = 0;
    let h = 0;
    let running = false;
    let visible = true;
    let started = false;
    let fade = 0;
    const fadeTarget = { n: 0 };
    let columns: Column[] = [];
    let ink = "27, 99, 255";
    let isLight = false;

    const syncColors = () => {
      ink = readCssRgb("--c-glow-a", "27, 99, 255");
      isLight = !document.documentElement.classList.contains("dark");
    };

    const seed = () => {
      const gap = w < 720 ? 24 : 22;
      const count = Math.max(10, Math.floor(w / gap));
      const trail = Math.max(12, Math.floor(h / 20) + 5);
      const font = w < 720 ? 12 : 13;

      columns = Array.from({ length: count }, (_, i) => {
        const pattern = (i % 2 === 0 ? 0 : 1) as 0 | 1;
        const cells: Cell[] = Array.from({ length: trail }, (_, n) => ({
          bit: nextBit(pattern, n),
          glow: Math.max(0, 1 - n / trail),
        }));

        return {
          x: i * gap + gap * 0.5,
          y: -Math.random() * h * 1.15,
          carry: Math.random() * font,
          speed: 0.45 + Math.random() * 1.1 + (i % 7) * 0.05,
          font,
          cells,
          phase: Math.random() * 40,
          pattern,
        };
      });
    };

    const resize = () => {
      w = root.clientWidth;
      h = root.clientHeight;
      if (!w || !h) return;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      seed();
    };

    const stepColumn = (col: Column) => {
      const step = col.font * 1.25;
      col.y += col.speed;
      col.carry += col.speed;

      while (col.carry >= step) {
        col.carry -= step;
        for (let i = col.cells.length - 1; i > 0; i--) {
          col.cells[i]!.bit = col.cells[i - 1]!.bit;
        }
        col.cells[0]!.bit = nextBit(
          col.pattern,
          Math.floor(col.y / step + col.phase),
        );
        col.cells[0]!.glow = 1;
      }

      for (let i = 0; i < col.cells.length; i++) {
        const target = Math.max(0.04, 1 - i / (col.cells.length * 0.88));
        col.cells[i]!.glow += (target - col.cells[i]!.glow) * 0.16;
      }

      const trailH = col.cells.length * step;
      if (col.y - trailH > h + step * 2) {
        col.y = -Math.random() * h * 0.4 - step;
        col.carry = 0;
        col.speed = 0.45 + Math.random() * 1.1;
        col.pattern = (col.pattern ^ 1) as 0 | 1;
      }
    };

    const draw = () => {
      if (!running || !visible) return;
      fade += (fadeTarget.n - fade) * 0.05;
      if (fade < 0.01 && fadeTarget.n === 0) {
        ctx.clearRect(0, 0, w, h);
        return;
      }

      ctx.clearRect(0, 0, w, h);
      ctx.save();
      ctx.globalAlpha = fade * (isLight ? 0.4 : 0.55);
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.shadowBlur = 0;

      for (let c = 0; c < columns.length; c++) {
        const col = columns[c]!;
        stepColumn(col);

        ctx.font = `500 ${col.font}px ui-monospace, "JetBrains Mono", Menlo, Consolas, monospace`;
        const step = col.font * 1.25;

        for (let i = 0; i < col.cells.length; i++) {
          const cell = col.cells[i]!;
          const y = col.y - i * step;
          if (y < -step || y > h + step) continue;

          const isHead = i === 0;
          const trailAlpha =
            (0.1 + cell.glow * 0.38) * (1 - i / col.cells.length);

          ctx.fillStyle = isHead
            ? rgba(ink, isLight ? 0.55 : 0.75)
            : rgba(ink, trailAlpha);

          ctx.fillText(String(cell.bit), col.x, y);
        }
      }

      ctx.restore();
    };

    const onVisibility = () => {
      visible = !document.hidden;
    };

    syncColors();
    resize();

    const ro = new ResizeObserver(resize);
    ro.observe(root);

    window.addEventListener("visibilitychange", onVisibility);
    const themeObserver = new MutationObserver(syncColors);
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });

    gsap.ticker.add(draw);

    let cancelled = false;
    introDone.then(() => {
      if (cancelled) return;
      started = true;
      running = true;
      gsap.to(fadeTarget, {
        n: 1,
        duration: 1.2,
        ease: "power2.out",
        delay: 0.08,
      });
    });

    const onScroll = () => {
      if (!started) return;
      const rect = root.getBoundingClientRect();
      const stillIn =
        rect.bottom > window.innerHeight * 0.1 &&
        rect.top < window.innerHeight * 0.95;
      fadeTarget.n = stillIn ? 1 : 0;
    };
    window.addEventListener("scroll", onScroll, { passive: true });

    return () => {
      cancelled = true;
      running = false;
      gsap.ticker.remove(draw);
      gsap.killTweensOf(fadeTarget);
      ro.disconnect();
      themeObserver.disconnect();
      window.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  return (
    <div
      ref={rootRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-0 overflow-hidden"
    >
      <canvas
        ref={canvasRef}
        className="absolute inset-0 h-full w-full opacity-90"
      />
    </div>
  );
}
