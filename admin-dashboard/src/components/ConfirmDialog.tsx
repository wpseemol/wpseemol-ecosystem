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
import { Button } from "@/components/ui/button";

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
          <Button variant="outline" onClick={() => finish(false)}>
            Cancel
          </Button>
          <Button autoFocus variant={opts?.danger ? "danger" : "default"} onClick={() => finish(true)}>
            {opts?.confirmLabel ?? "Confirm"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );

  return [confirm, dialog];
}
