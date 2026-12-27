"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

type Photo = { id: string; url: string };

type Props = {
  photos: Photo[];
  title: string;
  /**
   * "strip": swipeable row. "hero": big first photo + thumbnails.
   * "compact": short cover for shared-place pages.
   * "cover": first photo only with a count badge, filling `className`.
   */
  variant?: "strip" | "hero" | "cover" | "compact";
  className?: string;
};

export function PhotoLightbox({
  photos,
  index,
  title,
  onIndex,
  onClose,
}: {
  photos: Photo[];
  index: number;
  title: string;
  onIndex: (i: number) => void;
  onClose: () => void;
}) {
  const count = photos.length;
  const go = (d: number) => onIndex((index + d + count) % count);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopImmediatePropagation();
        onClose();
      } else if (e.key === "ArrowRight") onIndex((index + 1) % count);
      else if (e.key === "ArrowLeft") onIndex((index - 1 + count) % count);
    };
    window.addEventListener("keydown", onKey, true);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey, true);
    };
  }, [index, count, onIndex, onClose]);

  const [touchX, setTouchX] = useState<number | null>(null);

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${title} photos`}
      className="sheet-fade fixed inset-0 z-1400 flex flex-col bg-black/95"
      onTouchStart={(e) => setTouchX(e.touches[0]?.clientX ?? null)}
      onTouchEnd={(e) => {
        if (touchX == null) return;
        const dx = (e.changedTouches[0]?.clientX ?? touchX) - touchX;
        if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1);
        setTouchX(null);
      }}
    >
      <div className="flex items-center justify-between gap-3 px-4 py-3 text-white">
        <p className="min-w-0 truncate text-sm">
          {title} · {index + 1}/{count}
        </p>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close photos"
          className="grid h-10 w-10 place-items-center rounded-full bg-white/10"
        >
          <svg
            viewBox="0 0 24 24"
            width={18}
            height={18}
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            strokeLinecap="round"
            aria-hidden
          >
            <path d="M6 6l12 12M18 6 6 18" />
          </svg>
        </button>
      </div>
      <div className="relative flex min-h-0 flex-1 items-center justify-center px-2 pb-6">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={photos[index].url}
          alt={`${title} — photo ${index + 1}`}
          className="max-h-full max-w-full rounded-lg object-contain"
        />
        {count > 1 ? (
          <>
            <button
              type="button"
              onClick={() => go(-1)}
              aria-label="Previous photo"
              className="absolute top-1/2 left-3 hidden h-11 w-11 -translate-y-1/2 place-items-center rounded-full bg-white/15 text-2xl text-white sm:grid"
            >
              ‹
            </button>
            <button
              type="button"
              onClick={() => go(1)}
              aria-label="Next photo"
              className="absolute top-1/2 right-3 hidden h-11 w-11 -translate-y-1/2 place-items-center rounded-full bg-white/15 text-2xl text-white sm:grid"
            >
              ›
            </button>
          </>
        ) : null}
      </div>
      {count > 1 ? (
        <div className="flex justify-center gap-1.5 pb-[calc(1rem+env(safe-area-inset-bottom))]">
          {photos.map((p, i) => (
            <button
              key={p.id}
              type="button"
              aria-label={`Photo ${i + 1}`}
              onClick={() => onIndex(i)}
              className={`h-2 rounded-full transition-all ${i === index ? "w-6 bg-white" : "w-2 bg-white/40"}`}
            />
          ))}
        </div>
      ) : null}
    </div>,
    document.body,
  );
}

/** Place photos with a tap-to-open full-screen viewer (swipe on phones). */
export function PhotoGallery({
  photos,
  title,
  variant = "strip",
  className = "",
}: Props) {
  const [open, setOpen] = useState<number | null>(null);
  if (!photos.length) return null;

  const tile = (p: Photo, i: number, className: string) => (
    <button
      key={p.id}
      type="button"
      onClick={() => setOpen(i)}
      aria-label={`Open photo ${i + 1} of ${photos.length}`}
      className={`group relative overflow-hidden rounded-xl border border-line bg-surface ${className}`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={p.url}
        alt=""
        loading="lazy"
        className="h-full w-full object-cover transition-transform duration-300 ease-(--ease-fluid) group-hover:scale-105 group-active:scale-100 motion-reduce:transition-none motion-reduce:group-hover:scale-100"
      />
      <span className="pointer-events-none absolute inset-0 hidden bg-black/0 transition-colors group-hover:bg-black/15 sm:block" />
      <span className="pointer-events-none absolute right-2 bottom-2 hidden rounded-md bg-black/70 px-2 py-1 text-2xs font-medium text-white opacity-0 transition-opacity group-hover:opacity-100 sm:block">
        Click to view
      </span>
    </button>
  );

  return (
    <>
      {variant === "cover" ? (
        <div className={`relative overflow-hidden rounded-xl ${className}`}>
          {tile(photos[0], 0, "absolute inset-0 block h-full w-full")}
          {photos.length > 1 ? (
            <span className="pointer-events-none absolute right-1.5 bottom-1.5 rounded-md bg-black/70 px-1.5 py-0.5 text-2xs font-medium text-white">
              1 / {photos.length}
            </span>
          ) : null}
        </div>
      ) : variant === "compact" ? (
        <div className={`flex flex-col gap-2 ${className}`}>
          <div className="group relative">
            {tile(photos[0], 0, "block h-40 w-full sm:h-44")}
            <div className="pointer-events-none absolute bottom-full left-0 z-10 mb-2 hidden w-72 origin-bottom scale-95 opacity-0 transition duration-200 group-hover:scale-100 group-hover:opacity-100 sm:block">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={photos[0].url}
                alt=""
                className="max-h-72 w-full rounded-xl border border-line bg-elev object-contain shadow-2xl"
              />
            </div>
            {photos.length > 1 ? (
              <span className="pointer-events-none absolute right-2 bottom-2 rounded-md bg-black/70 px-2 py-1 text-[12px] font-medium text-white">
                1 / {photos.length} · tap to view
              </span>
            ) : (
              <span className="pointer-events-none absolute right-2 bottom-2 hidden rounded-md bg-black/70 px-2 py-1 text-[12px] font-medium text-white sm:block">
                Hover to enlarge · click to view
              </span>
            )}
          </div>
          {photos.length > 1 ? (
            <div className="grid grid-cols-4 gap-1.5">
              {photos.slice(1).map((p, i) => tile(p, i + 1, "aspect-4/3"))}
            </div>
          ) : null}
        </div>
      ) : variant === "hero" ? (
        <div className="flex flex-col gap-2">
          <div className="group relative">
            {tile(photos[0], 0, "block aspect-4/3 w-full")}
            <div className="pointer-events-none absolute inset-x-0 bottom-full z-10 mb-2 hidden origin-bottom scale-95 opacity-0 transition duration-200 group-hover:scale-100 group-hover:opacity-100 sm:block">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={photos[0].url}
                alt=""
                className="mx-auto max-h-72 w-auto rounded-xl border border-line bg-elev object-contain shadow-2xl"
              />
            </div>
            {photos.length > 1 ? (
              <span className="pointer-events-none absolute right-2 bottom-2 rounded-md bg-black/70 px-2 py-1 text-[12px] font-medium text-white">
                1 / {photos.length} · tap to view
              </span>
            ) : (
              <span className="pointer-events-none absolute right-2 bottom-2 hidden rounded-md bg-black/70 px-2 py-1 text-[12px] font-medium text-white sm:block">
                Hover to enlarge · click to view
              </span>
            )}
          </div>
          {photos.length > 1 ? (
            <div className="grid grid-cols-5 gap-2">
              {photos.slice(1).map((p, i) => tile(p, i + 1, "aspect-4/3"))}
            </div>
          ) : null}
        </div>
      ) : (
        <div className="-mx-1 flex snap-x snap-mandatory gap-2 overflow-x-auto px-1 pb-1 scrollbar-none">
          {photos.map((p, i) =>
            tile(p, i, "aspect-4/3 w-[72%] shrink-0 snap-start sm:w-[46%]"),
          )}
        </div>
      )}
      {open != null ? (
        <PhotoLightbox
          photos={photos}
          index={open}
          title={title}
          onIndex={setOpen}
          onClose={() => setOpen(null)}
        />
      ) : null}
    </>
  );
}
