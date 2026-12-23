import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

const FIELD =
  "h-9 w-full min-w-0 rounded-lg border border-line bg-surface px-3 text-sm text-body outline-none transition-colors placeholder:text-muted focus-visible:border-brand-500 focus-visible:ring-2 focus-visible:ring-brand-500/25 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-danger";

function Input({ className, type, ...props }: ComponentProps<"input">) {
  return <input type={type} data-slot="input" className={cn(FIELD, className)} {...props} />;
}

function Textarea({ className, ...props }: ComponentProps<"textarea">) {
  return <textarea data-slot="textarea" className={cn(FIELD, "h-auto min-h-20 py-2", className)} {...props} />;
}

/** Styled native `<select>` (shadcn "native-select") — keyboard + mobile pickers for free. */
function NativeSelect({ className, ...props }: ComponentProps<"select">) {
  return (
    <select
      data-slot="native-select"
      className={cn(
        FIELD,
        "appearance-none bg-[url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%2216%22 height=%2216%22 viewBox=%220 0 24 24%22 fill=%22none%22 stroke=%22%238b93a7%22 stroke-width=%222%22><path d=%22m6 9 6 6 6-6%22/></svg>')] bg-position-[right_0.6rem_center] bg-no-repeat pr-8",
        className,
      )}
      {...props}
    />
  );
}

function Label({ className, ...props }: ComponentProps<"label">) {
  return <label data-slot="label" className={cn("text-sm font-medium text-body", className)} {...props} />;
}

export { Input, Label, NativeSelect, Textarea };
