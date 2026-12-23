import { useEffect, useId, useMemo, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { shortDate } from "@/lib/format";

type Point = { date: string } & Record<string, number | string>;

/**
 * Responsive SVG area chart (no chart library). `keys` are drawn back to front;
 * hovering a day shows its values.
 */
export function AreaChart({
  data,
  keys,
  height = 220,
  className,
}: {
  data: Point[];
  keys: { key: string; label: string; color: string }[];
  height?: number;
  className?: string;
}) {
  const id = useId();
  const [hover, setHover] = useState<number | null>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(720);
  const H = height;

  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setW(Math.max(240, Math.round(entry.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const pad = { t: 12, r: 8, b: 24, l: 36 };

  const max = useMemo(() => {
    let m = 0;
    for (const d of data) for (const k of keys) m = Math.max(m, Number(d[k.key]) || 0);
    return niceMax(m);
  }, [data, keys]);

  const x = (i: number) => pad.l + (data.length <= 1 ? 0 : (i / (data.length - 1)) * (W - pad.l - pad.r));
  const y = (v: number) => pad.t + (1 - v / max) * (H - pad.t - pad.b);
  const ticks = [0, max / 2, max];
  const labelEvery = Math.max(1, Math.ceil(data.length / Math.max(2, Math.floor(W / 90))));

  return (
    <div ref={boxRef} className={cn("relative w-full", className)}>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        width={W}
        height={H}
        className="block w-full touch-pan-y overflow-visible"
        role="img"
        aria-label={keys.map((k) => k.label).join(" and ") + " per day"}
        onPointerLeave={(e) => e.pointerType === "mouse" && setHover(null)}
      >
        <defs>
          {keys.map((k) => (
            <linearGradient key={k.key} id={`${id}-${k.key}`} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor={k.color} stopOpacity={0.35} />
              <stop offset="100%" stopColor={k.color} stopOpacity={0} />
            </linearGradient>
          ))}
        </defs>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} stroke="var(--c-line)" strokeDasharray="3 4" />
            <text x={pad.l - 8} y={y(t) + 4} textAnchor="end" className="fill-muted font-mono text-[10px]">
              {compact(t)}
            </text>
          </g>
        ))}
        {data.map((d, i) =>
          (i % labelEvery === 0 && data.length - 1 - i >= labelEvery * 0.75) || i === data.length - 1 ? (
            <text
              key={d.date}
              x={x(i)}
              y={H - 6}
              textAnchor={i === 0 ? "start" : i === data.length - 1 ? "end" : "middle"}
              className="fill-muted font-mono text-[10px]"
            >
              {shortDate(d.date)}
            </text>
          ) : null,
        )}
        {keys.map((k) => {
          const line = data.map((d, i) => `${i ? "L" : "M"}${x(i)},${y(Number(d[k.key]) || 0)}`).join(" ");
          return (
            <g key={k.key}>
              {data.length ? (
                <path d={`${line} L${x(data.length - 1)},${y(0)} L${x(0)},${y(0)} Z`} fill={`url(#${id}-${k.key})`} />
              ) : null}
              <path d={line} fill="none" stroke={k.color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
            </g>
          );
        })}
        {hover !== null && data[hover] ? (
          <g>
            <line x1={x(hover)} x2={x(hover)} y1={pad.t} y2={H - pad.b} stroke="var(--c-muted)" strokeOpacity={0.4} />
            {keys.map((k) => (
              <circle key={k.key} cx={x(hover)} cy={y(Number(data[hover][k.key]) || 0)} r={3.5} fill={k.color} />
            ))}
          </g>
        ) : null}
        {data.map((d, i) => (
          <rect
            key={d.date}
            x={x(i) - (W - pad.l - pad.r) / Math.max(1, data.length - 1) / 2}
            y={0}
            width={(W - pad.l - pad.r) / Math.max(1, data.length - 1)}
            height={H}
            fill="transparent"
            onPointerEnter={() => setHover(i)}
            onPointerDown={() => setHover(i)}
          />
        ))}
      </svg>
      {hover !== null && data[hover] ? (
        <div
          className="pointer-events-none absolute top-0 rounded-lg border border-line bg-elev px-3 py-2 text-xs shadow-lg"
          style={{
            left: `${(x(hover) / W) * 100}%`,
            transform: `translateX(${hover > data.length / 2 ? "calc(-100% - 10px)" : "10px"})`,
          }}
        >
          <p className="font-medium text-body">{shortDate(data[hover].date, true)}</p>
          {keys.map((k) => (
            <p key={k.key} className="mt-1 flex items-center gap-2 text-muted">
              <span className="size-2 rounded-full" style={{ background: k.color }} />
              {k.label}
              <span className="ml-auto pl-3 font-mono text-body">{Number(data[hover][k.key]) || 0}</span>
            </p>
          ))}
        </div>
      ) : null}
    </div>
  );
}

/** Horizontal bars — label, value, share of the largest. */
export function BarList({
  items,
  format = (n) => n.toLocaleString(),
  empty = "No data yet.",
}: {
  items: { label: string; value: number; hint?: string }[];
  format?: (n: number) => string;
  empty?: string;
}) {
  const max = Math.max(1, ...items.map((i) => i.value));
  if (!items.length) return <p className="py-6 text-center text-sm text-muted">{empty}</p>;
  return (
    <ul className="flex flex-col gap-2">
      {items.map((it) => (
        <li key={it.label} className="relative overflow-hidden rounded-lg">
          <div className="absolute inset-y-0 left-0 rounded-lg bg-brand-500/12" style={{ width: `${(it.value / max) * 100}%` }} />
          <div className="relative flex items-center justify-between gap-3 px-3 py-2 text-sm">
            <span className="min-w-0 truncate">
              {it.label}
              {it.hint ? <span className="ml-2 text-xs text-muted">{it.hint}</span> : null}
            </span>
            <span className="shrink-0 font-mono text-xs text-body">{format(it.value)}</span>
          </div>
        </li>
      ))}
    </ul>
  );
}

function niceMax(v: number): number {
  if (v <= 4) return 4;
  const p = 10 ** Math.floor(Math.log10(v));
  const n = v / p;
  return (n <= 2 ? 2 : n <= 5 ? 5 : 10) * p;
}

function compact(n: number): string {
  if (n >= 1_000_000) return `${+(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1000) return `${+(n / 1000).toFixed(1)}k`;
  return String(Math.round(n));
}
