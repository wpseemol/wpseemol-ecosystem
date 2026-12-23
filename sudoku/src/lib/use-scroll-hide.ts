"use client";

import { useEffect, useState } from "react";

/**
 * true while the user scrolls down (past `offset`), false on any scroll up or
 * near the top. Small jitters under `threshold` px are ignored.
 */
export function useScrollHide({ offset = 72, threshold = 8, disabled = false } = {}): boolean {
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    if (disabled) {
      setHidden(false);
      return;
    }
    let lastY = window.scrollY;
    let frame = 0;
    const update = () => {
      frame = 0;
      const y = Math.max(0, window.scrollY);
      const delta = y - lastY;
      if (y < offset) {
        setHidden(false);
        lastY = y;
      } else if (Math.abs(delta) >= threshold) {
        setHidden(delta > 0);
        lastY = y;
      }
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [offset, threshold, disabled]);

  return hidden;
}
