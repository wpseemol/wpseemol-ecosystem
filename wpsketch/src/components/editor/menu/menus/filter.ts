import type { FilterName } from "@/types/editor";
import { ed, run, type MenuCtx } from "../context";
import { SEP, type MenuEntry } from "../types";

const f = (name: FilterName, value?: number) => run(() => void ed().applyFilter(name, value));

export function filterMenu(c: MenuCtx): MenuEntry[] {
  const off = c.layer?.kind !== "raster";
  const group = (label: string, children: MenuEntry[]): MenuEntry => ({ label, disabled: off, children });

  return [
    {
      label: c.lastFilter ? `Last Filter (${c.lastFilter.name})` : "Last Filter",
      shortcut: "Alt+Ctrl + F",
      disabled: !c.lastFilter || off,
      action: run(() => void ed().repeatLastFilter()),
    },
    SEP,
    { label: "Filter Gallery...", disabled: true },
    { label: "Lens Correction...", disabled: off, action: f("vignette", 0.35) },
    { label: "Camera Raw...", shortcut: "Shift+Ctrl + A", action: run(() => ed().setActiveFlyout("adjust")) },
    { label: "Liquify...", disabled: true },
    { label: "Vanishing Point...", disabled: true },
    SEP,
    { label: "3D", disabled: true, children: [] },
    group("Blur", [
      { label: "Box Blur", action: f("blur", 2) },
      { label: "Gaussian Blur", action: f("blur", 4) },
      { label: "Strong Blur", action: f("blur", 12) },
      { label: "Motion Blur", action: f("motionBlur", 16) },
    ]),
    group("Blur Gallery", [{ label: "Tilt-Shift", action: f("tiltShift", 10) }]),
    group("Distort", [
      { label: "Ripple", action: f("ripple", 6) },
      { label: "Wave", action: f("ripple", 14) },
    ]),
    group("Noise", [
      { label: "Add Noise", action: f("noise", 25) },
      { label: "Reduce Noise", action: f("blur", 1) },
    ]),
    group("Pixelate", [
      { label: "Mosaic", action: f("pixelate", 12) },
      { label: "Mosaic (Large)", action: f("pixelate", 32) },
    ]),
    group("Render", [
      { label: "Clouds", action: f("clouds") },
      { label: "Vignette", action: f("vignette", 0.55) },
    ]),
    group("Sharpen", [
      { label: "Sharpen", action: f("sharpen", 1) },
      { label: "Sharpen More", action: f("sharpen", 2) },
    ]),
    group("Stylize", [
      { label: "Emboss", action: f("emboss") },
      { label: "Find Edges", action: f("findEdges") },
      { label: "Solarize", action: f("solarize") },
      { label: "Sepia", action: f("sepia") },
    ]),
    group("Other", [
      { label: "High Pass", action: f("highPass", 6) },
      { label: "Offset", action: f("offset") },
    ]),
    { label: "Fourier", disabled: true, children: [] },
  ];
}
