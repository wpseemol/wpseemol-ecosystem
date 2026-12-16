'use client';

type Props = {
  src: string | null | undefined;
  name: string;
  size?: number;
  className?: string;
};

/**
 * Profile photo — plain <img> with no-referrer so Google avatars load.
 * (Next/Image + Google often shows a broken icon.)
 */
export default function UserAvatar({
  src,
  name,
  size = 64,
  className = '',
}: Props) {
  const initial = (name.trim()[0] || '?').toUpperCase();

  if (!src) {
    return (
      <div
        className={`grid place-items-center rounded-full bg-surface font-semibold ${className}`}
        style={{ width: size, height: size, fontSize: Math.max(12, size * 0.35) }}
        aria-hidden
      >
        {initial}
      </div>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt=""
      width={size}
      height={size}
      referrerPolicy="no-referrer"
      className={`rounded-full object-cover ${className}`}
      style={{ width: size, height: size }}
    />
  );
}
