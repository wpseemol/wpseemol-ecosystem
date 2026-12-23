"use client";

import { useEffect, useRef, useState, type ComponentProps } from "react";
import { Dialog as DialogPrimitive } from "radix-ui";
import { cn } from "@/lib/utils";

/*
 * shadcn/ui Dialog on the wpseemol design tokens (bg-elev, border-line,
 * text-body, brand). Identical in every app — tic-tac-toe is the source.
 *
 * Layout: header and footer stay put, only <DialogBody> scrolls. Phones get a
 * bottom sheet, `sm` and up a centered card.
 */

function Dialog(props: ComponentProps<typeof DialogPrimitive.Root>) {
  return <DialogPrimitive.Root data-slot="dialog" {...props} />;
}

function DialogTrigger(props: ComponentProps<typeof DialogPrimitive.Trigger>) {
  return <DialogPrimitive.Trigger data-slot="dialog-trigger" {...props} />;
}

function DialogPortal(props: ComponentProps<typeof DialogPrimitive.Portal>) {
  return <DialogPrimitive.Portal data-slot="dialog-portal" {...props} />;
}

function DialogClose(props: ComponentProps<typeof DialogPrimitive.Close>) {
  return <DialogPrimitive.Close data-slot="dialog-close" {...props} />;
}

function DialogOverlay({
  className,
  ...props
}: ComponentProps<typeof DialogPrimitive.Overlay>) {
  return (
    <DialogPrimitive.Overlay
      data-slot="dialog-overlay"
      className={cn(
        "fixed inset-0 z-1200 bg-black/65 backdrop-blur-[3px]",
        "data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=closed]:animate-out data-[state=closed]:fade-out-0",
        className,
      )}
      {...props}
    />
  );
}

function CloseIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      width={18}
      height={18}
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      aria-hidden
    >
      <path d="M6 6l12 12M18 6 6 18" />
    </svg>
  );
}

const SIZES = {
  sm: "sm:max-w-md",
  md: "sm:max-w-xl",
  lg: "sm:max-w-2xl",
} as const;

function DialogContent({
  className,
  children,
  showCloseButton = true,
  size = "sm",
  ...props
}: ComponentProps<typeof DialogPrimitive.Content> & {
  showCloseButton?: boolean;
  /** Card width from `sm` up: sm 28rem · md 36rem · lg 42rem. */
  size?: keyof typeof SIZES;
}) {
  return (
    <DialogPortal>
      <DialogOverlay />
      <DialogPrimitive.Content
        data-slot="dialog-content"
        className={cn(
          // Phone: bottom sheet. sm+: centered card.
          "fixed inset-x-0 bottom-0 z-1200 flex max-h-[92dvh] flex-col overflow-hidden rounded-t-3xl",
          "sm:inset-x-auto sm:bottom-auto sm:top-1/2 sm:left-1/2 sm:w-[calc(100%-2rem)] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:max-h-[min(88dvh,780px)] sm:rounded-3xl",
          // Premium surface: hairline ring, brand glow on top, deep shadow.
          SIZES[size],
          "border border-line bg-elev text-body shadow-[0_32px_80px_-24px_rgba(0,0,0,0.7)] ring-1 ring-white/[0.04]",
          "before:pointer-events-none before:absolute before:inset-x-10 before:top-0 before:h-px before:bg-linear-to-r before:from-transparent before:via-brand-500/70 before:to-transparent",
          "outline-none data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:slide-in-from-bottom-8 sm:data-[state=open]:slide-in-from-bottom-0 sm:data-[state=open]:zoom-in-95",
          "data-[state=closed]:animate-out data-[state=closed]:fade-out-0",
          className,
        )}
        {...props}
      >
        <div
          aria-hidden
          className="mx-auto mt-2.5 h-1 w-10 shrink-0 rounded-full bg-line sm:hidden"
        />
        {children}
        {showCloseButton ? (
          <DialogPrimitive.Close
            data-slot="dialog-close"
            aria-label="Close"
            className="absolute top-4 right-4 grid h-9 w-9 place-items-center rounded-full border border-line bg-surface text-body transition-colors hover:border-brand-500 hover:bg-brand-500/10 focus-visible:outline-2 focus-visible:outline-brand-500 disabled:opacity-50 sm:top-5 sm:right-5"
          >
            <CloseIcon />
          </DialogPrimitive.Close>
        ) : null}
      </DialogPrimitive.Content>
    </DialogPortal>
  );
}

function DialogHeader({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="dialog-header"
      className={cn(
        "flex shrink-0 flex-col gap-1 px-5 pt-3 pr-16 pb-3 sm:px-6 sm:pt-6 sm:pr-16",
        className,
      )}
      {...props}
    />
  );
}

function ChevronDownIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      width={18}
      height={18}
      fill="none"
      stroke="currentColor"
      strokeWidth={2.2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

/**
 * The only part that scrolls — header and footer stay visible. No visible
 * scrollbar: while more content is below, a fade + "more below" button shows;
 * each click scrolls further.
 */
function DialogBody({ className, children, ...props }: ComponentProps<"div">) {
  const ref = useRef<HTMLDivElement>(null);
  const [moreBelow, setMoreBelow] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () =>
      setMoreBelow(el.scrollHeight - el.scrollTop - el.clientHeight > 8);
    update();
    el.addEventListener("scroll", update, { passive: true });
    const ro = new ResizeObserver(update);
    ro.observe(el);
    for (const child of Array.from(el.children)) ro.observe(child);
    return () => {
      el.removeEventListener("scroll", update);
      ro.disconnect();
    };
  }, []);

  const scrollMore = () => {
    const el = ref.current;
    if (!el) return;
    el.scrollBy({ top: Math.max(120, el.clientHeight * 0.7), behavior: "smooth" });
  };

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <div
        ref={ref}
        data-slot="dialog-body"
        className={cn(
          "min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pt-1 pb-5 [scrollbar-width:none] sm:px-6 [&::-webkit-scrollbar]:hidden",
          className,
        )}
        {...props}
      >
        <div>{children}</div>
      </div>
      <div
        aria-hidden
        className={cn(
          "pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-linear-to-t from-elev to-transparent transition-opacity duration-200",
          moreBelow ? "opacity-100" : "opacity-0",
        )}
      />
      <button
        type="button"
        onClick={scrollMore}
        aria-label="Scroll down for more"
        tabIndex={moreBelow ? 0 : -1}
        className={cn(
          "absolute bottom-2.5 left-1/2 grid h-9 w-9 -translate-x-1/2 place-items-center rounded-full border border-line bg-surface text-body shadow-lg transition-all duration-200 hover:border-brand-500 hover:bg-brand-500/15",
          moreBelow
            ? "translate-y-0 opacity-100"
            : "pointer-events-none translate-y-2 opacity-0",
        )}
      >
        <span className="animate-bounce [animation-duration:1.6s]">
          <ChevronDownIcon />
        </span>
      </button>
    </div>
  );
}

function DialogFooter({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="dialog-footer"
      className={cn(
        "flex shrink-0 flex-col-reverse gap-2 border-t border-line bg-elev px-5 pt-3 pb-[calc(0.85rem+env(safe-area-inset-bottom))] sm:flex-row sm:justify-end sm:px-6 sm:pb-5",
        className,
      )}
      {...props}
    />
  );
}

function DialogTitle({
  className,
  ...props
}: ComponentProps<typeof DialogPrimitive.Title>) {
  return (
    <DialogPrimitive.Title
      data-slot="dialog-title"
      className={cn(
        "font-display text-xl leading-tight text-body sm:text-[1.4rem]",
        className,
      )}
      {...props}
    />
  );
}

function DialogDescription({
  className,
  ...props
}: ComponentProps<typeof DialogPrimitive.Description>) {
  return (
    <DialogPrimitive.Description
      data-slot="dialog-description"
      className={cn("text-[13px] leading-snug text-body/75", className)}
      {...props}
    />
  );
}

export {
  Dialog,
  DialogBody,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogOverlay,
  DialogPortal,
  DialogTitle,
  DialogTrigger,
};
