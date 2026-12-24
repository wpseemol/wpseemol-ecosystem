"use client";

import { useEffect, useRef, useState } from "react";
import { AD_SELF_PROJECT, useAdUser } from "@/lib/ad-user";
import { ensureAdFeed, nextAdRotationMs } from "@/lib/ad-feed";
import {
  adInventorySize,
  pickNextCreative,
  type BrandCreative,
} from "@/lib/ad-factory";

type Props = {
  format?: "sky" | "banner" | "box" | "responsive";
  className?: string;
  allowEmpty?: boolean;
  preferKind?: BrandCreative["kind"];
  /** `hide`: close empties the slot for 90s. `next`: close swaps in another ad (for reserved ad space). */
  closeMode?: "hide" | "next";
};

const SLOT_CLOSE_MS = 90_000;

function displayHost(href: string) {
  try {
    return new URL(href).hostname.replace(/^www\./, "");
  } catch {
    return "wpseemol.site";
  }
}

/** Shown: backend-api's rotation range (30s–10min by default). Gap: 4–12s. */
function nextCycleMs(filled: boolean) {
  if (filled) return nextAdRotationMs();
  return 4000 + Math.floor(Math.random() * 8000);
}

/**
 * Theme-matched sponsored unit from a huge generative inventory
 * (all running projects × patterns × tones). Close = this slot only.
 *
 * Shared ad kit: this file, PageAds.tsx, lib/ad-catalog.ts, lib/ad-factory.ts,
 * app/ads.css and public/ads/* are identical in every ecosystem app. Only
 * lib/ad-user.ts differs per app.
 */
export function BrandAdSlot({
  format = "box",
  className = "",
  allowEmpty = true,
  closeMode = "hide",
}: Props) {
  const { photo, name } = useAdUser();

  const [creative, setCreative] = useState<BrandCreative | null>(null);
  const [filled, setFilled] = useState(false);
  const [ready, setReady] = useState(false);
  const [slotClosed, setSlotClosed] = useState(false);
  const closedTimer = useRef(0);
  const closedRef = useRef(false);
  const lastRef = useRef<BrandCreative | null>(null);
  const inventory = adInventorySize(AD_SELF_PROJECT);

  useEffect(() => {
    let cancelled = false;
    let timer = 0;
    let isFilled = false;

    const start = () => {
      const opts = {
        self: AD_SELF_PROJECT,
        userPhoto: photo,
        userName: name,
        preferMedia: Math.random() < 0.42,
      };
      const first = pickNextCreative(null, opts);
      lastRef.current = first;
      setCreative(first);
      const startFilled = allowEmpty ? Math.random() > 0.18 : true;
      setFilled(startFilled);
      setReady(true);

      const reduced = window.matchMedia(
        "(prefers-reduced-motion: reduce)",
      ).matches;
      if (reduced) return;

      isFilled = startFilled;

      const schedule = () => {
        timer = window.setTimeout(() => {
          if (closedRef.current) {
            schedule();
            return;
          }
          if (!allowEmpty) {
            const next = pickNextCreative(lastRef.current, {
              self: AD_SELF_PROJECT,
              userPhoto: photo,
              userName: name,
              preferMedia: Math.random() < 0.4,
            });
            lastRef.current = next;
            setCreative(next);
            setFilled(true);
            isFilled = true;
            schedule();
            return;
          }

          if (isFilled) {
            isFilled = false;
            setFilled(false);
          } else {
            const next = pickNextCreative(lastRef.current, {
              self: AD_SELF_PROJECT,
              userPhoto: photo,
              userName: name,
              preferMedia: Math.random() < 0.45,
            });
            lastRef.current = next;
            setCreative(next);
            isFilled = true;
            setFilled(true);
          }
          schedule();
        }, nextCycleMs(isFilled));
      };
      schedule();
    };

    void ensureAdFeed().then(() => {
      if (!cancelled) start();
    });
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      window.clearTimeout(closedTimer.current);
    };
  }, [allowEmpty, photo, name]);

  function closeThisSlot() {
    if (closeMode === "next") {
      const next = pickNextCreative(lastRef.current, {
        self: AD_SELF_PROJECT,
        userPhoto: photo,
        userName: name,
        preferMedia: Math.random() < 0.45,
      });
      lastRef.current = next;
      setCreative(next);
      setFilled(true);
      return;
    }
    closedRef.current = true;
    setSlotClosed(true);
    setFilled(false);
    window.clearTimeout(closedTimer.current);
    closedTimer.current = window.setTimeout(() => {
      closedTimer.current = 0;
      closedRef.current = false;
      setSlotClosed(false);
      const next = pickNextCreative(lastRef.current, {
        self: AD_SELF_PROJECT,
        userPhoto: photo,
        userName: name,
        preferMedia: true,
      });
      lastRef.current = next;
      setCreative(next);
      setFilled(true);
    }, SLOT_CLOSE_MS);
  }

  if (!ready || slotClosed || !filled || !creative) return null;

  const layout = creative.layout ?? "card";
  const isBanner = format === "banner";
  const hasMedia = Boolean(creative.media) && !isBanner && layout === "card";
  const hasPortrait =
    Boolean(creative.portraitSrc) && !isBanner && layout === "card";
  const host = displayHost(creative.href);
  const initial = (
    creative.headline.trim().charAt(0) ||
    host.charAt(0) ||
    "W"
  ).toUpperCase();

  return (
    <aside
      className={`gads gads--${format} gads--${creative.kind} gads--pat-${creative.pattern} gads--as-${layout} ${hasMedia ? "gads--media" : ""} ${hasPortrait ? "gads--portrait" : ""} ${className}`}
      aria-label="Advertisement"
      data-ad-inventory={inventory}
      data-ad-project={creative.projectId}
    >
      <div className="gads__bar">
        <span className="gads__admark" aria-hidden>
          Ad
        </span>
        <span className="gads__sponsored">
          {layout === "poster" || layout === "banner"
            ? "Sponsored"
            : layout === "text"
              ? creative.label
              : creative.media
                ? creative.media.type === "gif"
                  ? "Sponsored · GIF"
                  : "Sponsored"
                : hasPortrait
                  ? "Sponsored · photo"
                  : creative.label}
        </span>
        <button
          type="button"
          onClick={closeThisSlot}
          className="gads__x"
          aria-label="Close this ad"
          title="Close ad"
        >
          <svg viewBox="0 0 24 24" width="12" height="12" aria-hidden>
            <path
              d="M6 6l12 12M18 6L6 18"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </svg>
        </button>
      </div>

      {(layout === "poster" || layout === "banner") && creative.media ? (
        <a
          href={creative.href}
          target="_blank"
          rel="noopener noreferrer sponsored"
          className={`gads__link gads__link--${layout}`}
        >
          <span className={`gads__${layout}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={creative.media.src}
              alt={creative.headline}
              className={`gads__${layout}-img`}
              loading="lazy"
              decoding="async"
            />
            {layout === "poster" ? (
              <span className="gads__poster-cap">
                <span className="gads__title">{creative.headline}</span>
                <span className="gads__cta">{creative.cta}</span>
              </span>
            ) : null}
          </span>
          {layout === "banner" ? (
            <span className="gads__banner-cap">
              <span className="gads__title">{creative.headline}</span>
              <span className="gads__cta">{creative.cta}</span>
            </span>
          ) : null}
        </a>
      ) : layout === "text" ? (
        <a
          href={creative.href}
          target="_blank"
          rel="noopener noreferrer sponsored"
          className="gads__link gads__link--text"
        >
          <span className="gads__host">{host}</span>
          <span className="gads__title">{creative.headline}</span>
          {creative.body ? (
            <span className="gads__desc">{creative.body}</span>
          ) : null}
          <span className="gads__text-cta">{creative.cta} →</span>
        </a>
      ) : (
        <a
          href={creative.href}
          target="_blank"
          rel="noopener noreferrer sponsored"
          className={`gads__link ${isBanner ? "gads__link--row" : ""} ${hasMedia ? "gads__link--media" : ""}`}
        >
          {hasMedia && creative.media ? (
            <div className="gads__media">
              {creative.media.src.endsWith(".svg") ? (
                <object
                  type="image/svg+xml"
                  data={creative.media.src}
                  className="gads__media-img"
                  aria-label={creative.media.alt || creative.headline}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={creative.media.src}
                    alt={creative.media.alt || creative.headline}
                    className="gads__media-img"
                  />
                </object>
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={creative.media.src}
                  alt={creative.media.alt || creative.headline}
                  className="gads__media-img"
                  loading="lazy"
                  decoding="async"
                />
              )}
              <div className="gads__media-cap">
                <span className="gads__title">{creative.headline}</span>
                <span className="gads__cta">{creative.cta}</span>
              </div>
            </div>
          ) : (
            <>
              {hasPortrait && creative.portraitSrc ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={creative.portraitSrc}
                  alt=""
                  className="gads__portrait"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div className="gads__icon" aria-hidden>
                  {initial}
                </div>
              )}
              <div className="gads__copy">
                <div className="gads__title">{creative.headline}</div>
                <div className="gads__meta">
                  <span className="gads__dot">Ad</span>
                  <span className="gads__host">{host}</span>
                </div>
                {!isBanner ? (
                  <div className="gads__desc">{creative.body}</div>
                ) : null}
                <div className="gads__cta-row">
                  <span className="gads__url">https://{host}</span>
                  <span className="gads__cta">{creative.cta}</span>
                </div>
              </div>
            </>
          )}
        </a>
      )}
    </aside>
  );
}
