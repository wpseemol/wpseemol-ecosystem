import { cn } from "@/lib/utils";

/** The `>` of `>_wpseemol`, drawn as SVG so weight and angle match at every size (same as wpseemol's Logo). */
export function LogoMark({ size = 14, className }: { size?: number; className?: string }) {
  return (
    <svg viewBox="0 0 14 16" width={size} height={(size / 14) * 16} fill="none" aria-hidden className={className}>
      <path d="M2 3.5 L8 8 L2 12.5" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Square app icon: `>_` on the dark tile (matches /favicon.svg). */
export function LogoTile({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "relative grid size-8 shrink-0 place-items-center rounded-lg bg-[#07090f] ring-1 ring-brand-500/45",
        className,
      )}
      aria-hidden
    >
      <span className="flex items-end gap-px pb-0.5">
        <LogoMark size={11} className="mb-0.5 text-brand-300" />
        <span className="mb-0.75 h-0.75 w-2 animate-caret rounded-full bg-brand-400" />
      </span>
    </span>
  );
}

/** `>_wpseemol` wordmark with the blinking terminal caret. */
export function BrandLogo({ size = "sm", className }: { size?: "sm" | "lg"; className?: string }) {
  const lg = size === "lg";
  return (
    <span
      className={cn(
        "inline-flex items-baseline font-mono font-bold leading-none",
        lg ? "gap-1.25 text-[26px]" : "gap-0.75 text-[15px]",
        className,
      )}
    >
      <span className="inline-flex items-center self-center text-brand-ink">
        <LogoMark size={lg ? 18 : 11} />
      </span>
      <span
        aria-hidden
        className={cn("inline-block animate-caret self-end rounded-full bg-brand-ink", lg ? "h-0.75 w-3.5" : "h-0.5 w-2")}
        style={{ marginBottom: "0.12em" }}
      />
      <span className="tracking-[-0.02em]">wpseemol</span>
    </span>
  );
}
