import { useCallback, useRef, useState, type ReactNode } from "react";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

type ConfirmOptions = {
  title: string;
  description?: string;
  confirmLabel?: string;
  /** Red confirm button for deletes. */
  danger?: boolean;
};

/**
 * shadcn replacement for `window.confirm`:
 * `const [confirm, confirmDialog] = useConfirm();` → render `confirmDialog`,
 * then `if (!(await confirm({ title: "Delete?" }))) return;`
 */
export function useConfirm(): [
  (opts: ConfirmOptions) => Promise<boolean>,
  ReactNode,
] {
  const [opts, setOpts] = useState<ConfirmOptions | null>(null);
  const resolver = useRef<((ok: boolean) => void) | null>(null);

  const confirm = useCallback((next: ConfirmOptions) => {
    resolver.current?.(false);
    setOpts(next);
    return new Promise<boolean>((resolve) => {
      resolver.current = resolve;
    });
  }, []);

  const finish = (ok: boolean) => {
    resolver.current?.(ok);
    resolver.current = null;
    setOpts(null);
  };

  const dialog = (
    <Dialog
      open={opts !== null}
      onOpenChange={(open) => {
        if (!open) finish(false);
      }}
    >
      <DialogContent
        {...(opts?.description ? {} : { "aria-describedby": undefined })}
      >
        <DialogHeader>
          <DialogTitle>{opts?.title}</DialogTitle>
        </DialogHeader>
        {opts?.description ? (
          <DialogBody>
            <DialogDescription className="text-sm">
              {opts.description}
            </DialogDescription>
          </DialogBody>
        ) : null}
        <DialogFooter>
          <button
            type="button"
            onClick={() => finish(false)}
            className="h-10 rounded-lg border border-line bg-surface px-4 text-sm font-medium text-body hover:bg-elev"
          >
            Cancel
          </button>
          <button
            type="button"
            autoFocus
            onClick={() => finish(true)}
            className={`h-10 rounded-lg border px-4 text-sm font-semibold text-white ${
              opts?.danger
                ? "border-danger bg-danger hover:opacity-90"
                : "border-brand-600 bg-brand-600 hover:opacity-90"
            }`}
          >
            {opts?.confirmLabel ?? "Confirm"}
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );

  return [confirm, dialog];
}
