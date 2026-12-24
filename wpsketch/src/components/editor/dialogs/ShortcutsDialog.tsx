"use client";

import { FormDialog, InfoRows } from "./shared";

const GROUPS: { title: string; rows: [string, string][] }[] = [
  {
    title: "View",
    rows: [
      ["Zoom In / Out", "Ctrl + + / Ctrl + -"],
      ["Fit The Area / Pixel to Pixel", "Ctrl + 0 / Ctrl + 1"],
      ["Extras · Rulers · Grid · Snap", "Ctrl + H · R · ' · ;"],
      ["Pan canvas", "Space + drag"],
      ["Hide panels", "Tab"],
    ],
  },
  {
    title: "File & Edit",
    rows: [
      ["New / Open", "Alt+Ctrl + N / Ctrl + O"],
      ["Save / Export", "Ctrl + S / Alt+Shift+Ctrl + S"],
      ["Print", "Ctrl + P"],
      ["Step Backward / Forward", "Ctrl + Z / Shift+Ctrl + Z"],
      ["Cut · Copy · Paste", "Ctrl + X · C · V"],
      ["Fill · Free Transform", "Shift + F5 · Alt+Ctrl + T"],
      ["Preferences", "Ctrl + K"],
    ],
  },
  {
    title: "Image, Layer & Select",
    rows: [
      ["Canvas Size / Image Size", "Alt+Ctrl + C / I"],
      ["Invert · Desaturate", "Ctrl + I · Shift+Ctrl + U"],
      ["Trim", "Ctrl + ."],
      ["New Layer · Layer via Copy", "Shift+Ctrl + N · Ctrl + J"],
      ["Group · Merge Down", "Ctrl + G · Ctrl + E"],
      ["Select All · Deselect", "Ctrl + A · Ctrl + D"],
      ["Last Filter", "Alt+Ctrl + F"],
    ],
  },
  {
    title: "Tools",
    rows: [
      ["Move · Marquee · Lasso · Wand", "V · M · L · W"],
      ["Crop · Eyedropper · Heal · Clone", "C · I · J · S"],
      ["Brush · Eraser · Gradient · Blur", "B · E · G · R"],
      ["Text · Pen · Shape · Hand · Zoom", "T · P · U · H · Z"],
      ["Swap / Default colors", "X / D"],
    ],
  },
];

export function ShortcutsDialog({ onClose }: { onClose: () => void }) {
  return (
    <FormDialog title="Keyboard Shortcuts" description="The same shortcuts as Photopea and Photoshop." formId="shortcuts" size="md" onClose={onClose}>
      {GROUPS.map((g) => (
        <section key={g.title}>
          <h3 className="mb-1.5 text-xs font-semibold tracking-widest text-body uppercase">{g.title}</h3>
          <InfoRows rows={g.rows} />
        </section>
      ))}
    </FormDialog>
  );
}
