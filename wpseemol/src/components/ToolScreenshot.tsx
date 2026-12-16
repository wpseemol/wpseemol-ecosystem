"use client";

import type { Tool } from "@/lib/tools";

type Props = {
  tool: Tool;
  active: boolean;
};

/** Browser-frame “screenshot” that swaps with the scroll-active tool. */
export default function ToolScreenshot({ tool, active }: Props) {
  const kind = tool.preview || "generic";

  return (
    <div
      className={`tool-shot absolute inset-0 transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] ${
        active
          ? "z-10 translate-y-0 scale-100 opacity-100"
          : "z-0 translate-y-4 scale-[0.96] opacity-0 pointer-events-none"
      }`}
      aria-hidden={!active}
    >
      <div className="flex h-full flex-col overflow-hidden rounded-2xl border border-line bg-elev shadow-[0_24px_60px_-28px_rgb(0_0_0_/0.55)]">
        <div className="flex items-center gap-2 border-b border-line bg-surface px-3 py-2.5">
          <span className="h-2.5 w-2.5 rounded-full bg-[color-mix(in_srgb,var(--danger)_70%,#999)]" />
          <span className="h-2.5 w-2.5 rounded-full bg-[color-mix(in_srgb,#e8b84a_80%,#999)]" />
          <span className="h-2.5 w-2.5 rounded-full bg-[color-mix(in_srgb,var(--signal)_70%,#999)]" />
          <div className="ml-2 flex-1 truncate rounded-md border border-line bg-elev px-2.5 py-1 font-mono text-[10px] text-muted">
            {tool.url.replace(/^https?:\/\//, "")}
          </div>
        </div>

        <div className="relative min-h-0 flex-1 overflow-hidden bg-ink">
          {tool.screenshot ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={tool.screenshot}
              alt=""
              className="h-full w-full object-cover object-top"
            />
          ) : (
            <PreviewCanvas kind={kind} tool={tool} />
          )}
        </div>
      </div>
    </div>
  );
}

function PreviewCanvas({
  kind,
  tool,
}: {
  kind: NonNullable<Tool["preview"]> | "generic";
  tool: Tool;
}) {
  if (kind === "map") {
    return (
      <div className="relative h-full min-h-[280px] w-full sm:min-h-[340px]">
        <div
          className="absolute inset-0"
          style={{
            background:
              "radial-gradient(circle at 40% 45%, color-mix(in srgb, var(--brand-500) 35%, #1a2338), #0b1020 70%)",
          }}
        />
        <div
          className="absolute inset-6 opacity-40"
          style={{
            backgroundImage:
              "linear-gradient(color-mix(in srgb, #fff 12%, transparent) 1px, transparent 1px), linear-gradient(90deg, color-mix(in srgb, #fff 12%, transparent) 1px, transparent 1px)",
            backgroundSize: "28px 28px",
          }}
        />
        <div className="absolute top-1/2 left-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full bg-brand-500 shadow-[0_0_0_8px_color-mix(in_srgb,var(--brand-500)_35%,transparent)]" />
        <div className="absolute right-4 bottom-4 left-4 rounded-xl border border-line bg-elev/95 p-3 backdrop-blur">
          <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted">
            Live pin
          </p>
          <p className="mt-1 font-display text-sm font-semibold text-body">
            {tool.name} · share link ready
          </p>
        </div>
      </div>
    );
  }

  if (kind === "board") {
    return (
      <div className="flex h-full min-h-[280px] flex-col gap-4 p-5 sm:min-h-[340px] sm:p-6">
        <div className="flex items-center justify-between">
          <p className="font-display text-lg font-bold text-body">You vs AI</p>
          <span className="rounded-full border border-brand-500/40 bg-brand-500/10 px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.12em] text-brand-ink">
            Live
          </span>
        </div>
        <div className="mx-auto grid aspect-square w-full max-w-[15rem] grid-cols-3 gap-2">
          {["X", "O", "X", "", "O", "", "", "", "X"].map((c, i) => (
            <div
              key={i}
              className="flex items-center justify-center rounded-xl border border-line bg-surface font-display text-2xl font-bold text-brand-ink"
            >
              {c || <span className="opacity-0">·</span>}
            </div>
          ))}
        </div>
        <p className="text-center font-mono text-[10px] uppercase tracking-[0.14em] text-muted">
          Perfect minimax · Google login
        </p>
      </div>
    );
  }

  if (kind === "feed") {
    return (
      <div className="flex h-full min-h-[280px] flex-col gap-3 p-4 sm:min-h-[340px] sm:p-5">
        <p className="font-display text-base font-bold text-body">Feed</p>
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            className="rounded-xl border border-line bg-surface p-3"
            style={{ opacity: 1 - i * 0.18 }}
          >
            <div className="mb-2 flex items-center gap-2">
              <span className="h-7 w-7 rounded-full bg-brand-500/30" />
              <span className="h-2 w-24 rounded bg-line" />
            </div>
            <div className="space-y-1.5">
              <div className="h-2 w-full rounded bg-line" />
              <div className="h-2 w-4/5 max-w-[80%] rounded bg-line" />
            </div>
            <div className="mt-2 flex gap-3 font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
              <span>Like</span>
              <span>Comment</span>
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-[280px] flex-col justify-between p-6 sm:min-h-[340px]">
      <span className="rounded-full border border-brand-500/35 bg-brand-500/10 px-3 py-1 font-mono text-2xs tracking-[0.14em] text-brand-ink uppercase">
        {tool.status}
      </span>
      <div>
        <p className="font-display text-3xl font-bold text-body">{tool.name}</p>
        <ul className="mt-4 space-y-2">
          {tool.highlights.slice(0, 3).map((h) => (
            <li key={h} className="flex gap-2 text-sm text-muted">
              <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-500" />
              {h}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
