import { useId } from "react";

/** wpSketch mark — a pencil drawing a vector curve. Same artwork as `src/app/icon.svg`. */
export function Logo({ className }: { className?: string }) {
  const gradient = useId();
  return (
    <svg
      viewBox="0 0 512 512"
      className={className}
      role="img"
      aria-label="wpSketch"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient id={gradient} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#2f7bff" />
          <stop offset="1" stopColor="#0a39b4" />
        </linearGradient>
      </defs>
      <rect width="512" height="512" rx="112" fill={`url(#${gradient})`} />
      <path
        d="M150 332 C190 410 270 430 320 380 C370 330 400 340 420 400"
        fill="none"
        stroke="#ffffff"
        strokeWidth="22"
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity=".95"
      />
      <circle cx="420" cy="400" r="22" fill="#ffffff" />
      <circle cx="420" cy="400" r="9" fill="#0a39b4" />
      <polygon points="404,124 356,76 176,256 224,304" fill="#ffffff" />
      <polygon points="404,124 356,76 327.7,104.3 375.7,152.3" fill="#b9d0ff" />
      <polygon points="176,256 224,304 150,330" fill="#dbe6ff" />
      <polygon points="150,330 157.8,307.8 172.2,322.2" fill="#0a1020" />
    </svg>
  );
}
