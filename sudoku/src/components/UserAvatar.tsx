"use client";

import { useState } from "react";

type Props = {
  src: string | null | undefined;
  name: string;
  size?: number;
  className?: string;
};

export function avatarInitial(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return "?";
  const base = trimmed.includes("@")
    ? trimmed.slice(0, trimmed.indexOf("@"))
    : trimmed;
  const first = base.split(/[\s._-]+/).find(Boolean) || base;
  const ch = first.charAt(0);
  return ch ? ch.toUpperCase() : "?";
}

function avatarTone(name: string): { bg: string; fg: string } {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = (hash * 31 + name.charCodeAt(i)) | 0;
  }
  const hues = [214, 222, 232, 198, 205];
  const h = hues[Math.abs(hash) % hues.length];
  return {
    bg: `oklch(0.55 0.14 ${h})`,
    fg: "#ffffff",
  };
}

function LetterAvatar({
  name,
  size,
  className,
}: {
  name: string;
  size: number;
  className: string;
}) {
  const initial = avatarInitial(name);
  const tone = avatarTone(name || initial);
  return (
    <div
      className={`grid shrink-0 place-items-center rounded-full font-semibold select-none ${className}`}
      style={{
        width: size,
        height: size,
        fontSize: Math.max(11, size * 0.38),
        background: tone.bg,
        color: tone.fg,
      }}
      aria-hidden
    >
      {initial}
    </div>
  );
}

/** Profile photo — plain img + no-referrer for Google avatars. */
export function UserAvatar({
  src,
  name,
  size = 32,
  className = "",
}: Props) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const failed = Boolean(src && failedSrc === src);

  if (!src || failed) {
    return <LetterAvatar name={name} size={size} className={className} />;
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      key={src}
      src={src}
      alt=""
      width={size}
      height={size}
      referrerPolicy="no-referrer"
      className={`shrink-0 rounded-full object-cover ${className}`}
      style={{ width: size, height: size }}
      onError={() => setFailedSrc(src)}
    />
  );
}
