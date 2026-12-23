import type { ComponentProps } from "react";
import { Slot } from "radix-ui";
import { cn } from "@/lib/utils";

const VARIANTS = {
  default: "bg-brand-600 text-white hover:bg-brand-500 border border-brand-600",
  outline: "border border-line bg-elev text-body hover:bg-surface",
  secondary: "border border-transparent bg-surface text-body hover:bg-line/60",
  ghost: "border border-transparent text-body hover:bg-surface",
  danger: "border border-danger bg-danger text-white hover:opacity-90",
  "danger-outline": "border border-danger/40 bg-transparent text-danger hover:bg-danger/10",
} as const;

const SIZES = {
  sm: "h-8 gap-1.5 rounded-lg px-3 text-xs",
  default: "h-9 gap-2 rounded-lg px-4 text-sm",
  lg: "h-10 gap-2 rounded-xl px-5 text-sm",
  icon: "size-9 rounded-lg",
  "icon-sm": "size-8 rounded-lg",
} as const;

export type ButtonProps = ComponentProps<"button"> & {
  variant?: keyof typeof VARIANTS;
  size?: keyof typeof SIZES;
  asChild?: boolean;
};

function Button({ className, variant = "default", size = "default", asChild, ...props }: ButtonProps) {
  const Comp = asChild ? Slot.Root : "button";
  return (
    <Comp
      data-slot="button"
      className={cn(
        "inline-flex shrink-0 items-center justify-center font-medium whitespace-nowrap transition-colors outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
        VARIANTS[variant],
        SIZES[size],
        className,
      )}
      {...props}
    />
  );
}

export { Button };
