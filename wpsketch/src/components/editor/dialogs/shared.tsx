"use client";

import type { FormEvent, ReactNode } from "react";
import { FlairButton } from "@/components/FlairButton";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export const inputCls =
  "h-10 w-full rounded-xl border border-line bg-surface px-3 text-sm text-body outline-none focus:border-brand-500";

export const chipCls = (active: boolean) =>
  `h-9 rounded-xl border text-xs font-semibold transition ${
    active ? "border-brand-500 bg-brand-500/15 text-body" : "border-line bg-surface text-body hover:border-brand-500/60"
  }`;

/** Popup with a form body and Cancel / OK in the footer. Omit `onSubmit` for a read-only popup. */
export function FormDialog({
  title,
  description,
  formId,
  submitLabel = "OK",
  size = "sm",
  error,
  onClose,
  onSubmit,
  children,
}: {
  title: string;
  description: string;
  formId: string;
  submitLabel?: string;
  size?: "sm" | "md" | "lg";
  error?: string | null;
  onClose: () => void;
  onSubmit?: () => void;
  children: ReactNode;
}) {
  const submit = (e: FormEvent) => {
    e.preventDefault();
    onSubmit?.();
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size={size}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <DialogBody>
          <form id={formId} noValidate onSubmit={submit} className="space-y-4">
            {children}
            {error && <p className="text-xs font-medium text-danger">{error}</p>}
          </form>
        </DialogBody>
        <DialogFooter>
          <FlairButton type="button" variant={onSubmit ? "stroke" : "primary"} className="px-4! py-2! text-sm!" onClick={onClose}>
            {onSubmit ? "Cancel" : "Done"}
          </FlairButton>
          {onSubmit && (
            <FlairButton type="submit" form={formId} variant="primary" className="px-5! py-2! text-sm!">
              {submitLabel}
            </FlairButton>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-semibold text-body">{label}</span>
      {children}
    </label>
  );
}

export function Check({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-center gap-2 text-xs text-body">
      <input type="checkbox" className="pp-check" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      {label}
    </label>
  );
}

export function InfoRows({ rows }: { rows: [string, string][] }) {
  return (
    <div className="divide-y divide-line rounded-xl border border-line bg-surface px-3 text-xs">
      {rows.map(([k, v]) => (
        <div key={k} className="flex items-center justify-between gap-3 py-2">
          <span className="text-body">{k}</span>
          <span className="font-mono font-semibold text-body">{v}</span>
        </div>
      ))}
    </div>
  );
}

export function toInt(value: string, min: number, max: number): number | null {
  const n = Math.round(Number(value));
  return Number.isFinite(n) && n >= min && n <= max ? n : null;
}
