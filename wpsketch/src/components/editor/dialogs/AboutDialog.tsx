"use client";

import { Logo } from "@/components/Logo";
import { openWebsite } from "@/lib/editor-ops";
import { FormDialog } from "./shared";

export function AboutDialog({ onClose }: { onClose: () => void }) {
  return (
    <FormDialog title="About wpSketch" description="Free layered photo editor in the browser." formId="about" onClose={onClose}>
      <div className="flex items-center gap-3">
        <Logo className="size-12 rounded-xl" />
        <p className="text-sm text-body">
          wpSketch is made by Seemol Chakroborti (wpseemol). Layers, filters, guides, cloud saves — no install needed.
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        {[
          ["Portfolio", ""],
          ["Hire Seemol", "/contact"],
          ["All Tools", "/tools"],
        ].map(([label, path]) => (
          <button
            key={label}
            type="button"
            onClick={() => openWebsite(path)}
            className="rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-body hover:border-brand-500"
          >
            {label}
          </button>
        ))}
      </div>
    </FormDialog>
  );
}
