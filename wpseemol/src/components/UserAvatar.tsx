'use client';

import { useEffect, useState } from 'react';

type Props = {
  src: string | null | undefined;
  name: string;
  size?: number;
  className?: string;
};

/** First letter of the first name (or email local-part). */
export function avatarInitial(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return '?';
  const base = trimmed.includes('@')
    ? trimmed.slice(0, trimmed.indexOf('@'))
    : trimmed;
  const first = base.split(/[\s._-]+/).find(Boolean) || base;
  const ch = first.charAt(0);
  return ch ? ch.toUpperCase() : '?';
}

/** Stable brand-tinted fill from the name so letter avatars feel intentional. */
function avatarTone(name: string): { bg: string; fg: string } {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = (hash * 31 + name.charCodeAt(i)) | 0;
  }
  const hues = [214, 222, 232, 198, 205];
  const h = hues[Math.abs(hash) % hues.length];
  return {
    bg: `oklch(0.55 0.14 ${h})`,
    fg: '#ffffff',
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

/**
 * Profile photo — plain <img> with no-referrer so Google avatars load.
 * Missing / broken image → first letter of first name.
 */
export default function UserAvatar({
  src,
  name,
  size = 64,
  className = '',
}: Props) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  const showImage = Boolean(src) && !failed;

  if (!showImage) {
    return <LetterAvatar name={name} size={size} className={className} />;
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      key={src!}
      src={src!}
      alt=""
      width={size}
      height={size}
      referrerPolicy="no-referrer"
      className={`shrink-0 rounded-full object-cover ${className}`}
      style={{ width: size, height: size }}
      onError={() => setFailed(true)}
    />
  );
}
