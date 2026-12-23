"use client";

import type { ReactNode } from "react";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

type Props = {
  title: string;
  description?: string;
  onClose: () => void;
  children: ReactNode;
  /** Pinned under the scrolling body (main action stays visible). */
  footer?: ReactNode;
};

/**
 * shadcn Dialog on our design: bottom sheet on phones, centered card from `sm`
 * up. Header and footer stay put; only the body scrolls. Render only while open.
 */
export function Sheet({
  title,
  description,
  onClose,
  children,
  footer,
}: Props) {
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        {...(description ? {} : { "aria-describedby": undefined })}
      >
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description ? (
            <DialogDescription>{description}</DialogDescription>
          ) : null}
        </DialogHeader>
        <DialogBody>{children}</DialogBody>
        {footer ? <DialogFooter>{footer}</DialogFooter> : null}
      </DialogContent>
    </Dialog>
  );
}
