import type { Cell } from "@/lib/ttt";
import { cn } from "@/lib/utils";

/** Small read-only board; the winning three cells glow. */
export function MiniBoard({
  board,
  line,
  className,
  size = "md",
}: {
  board: Cell[];
  line?: readonly number[] | null;
  className?: string;
  size?: "sm" | "md" | "lg";
}) {
  const win = new Set(line ?? []);
  return (
    <div
      role="img"
      aria-label={`Final board: ${board.map((c) => c || "empty").join(", ")}`}
      className={cn(
        "grid shrink-0 grid-cols-3 rounded-2xl border border-line bg-surface",
        size === "sm" && "size-14 gap-0.5 p-1",
        size === "md" && "size-36 gap-1.5 p-2",
        size === "lg" && "size-52 gap-2 p-2.5 sm:size-60",
        className,
      )}
    >
      {board.map((c, i) => (
        <span
          key={i}
          className={cn(
            "grid place-items-center rounded-lg border font-display font-extrabold leading-none",
            size === "sm" ? "rounded-sm border-transparent text-2xs" : "border-line",
            size === "md" && "text-2xl",
            size === "lg" && "text-4xl sm:text-5xl",
            c === "X" ? "text-brand-500" : "text-accent-500",
            win.has(i) ? "mini-win border-transparent bg-brand-500/15" : "bg-elev",
            win.has(i) && c === "O" && "bg-accent-500/15",
          )}
          style={win.has(i) ? { animationDelay: `${[...win].indexOf(i) * 120}ms` } : undefined}
        >
          {c}
        </span>
      ))}
    </div>
  );
}
