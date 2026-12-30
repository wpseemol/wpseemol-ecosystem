import type { MarqueeStyle, SelectionMode, ShapeType } from "@/types/editor";

const KEY = "wpsketch-tool-prefs";

export type ToolPrefs = {
  picks: Record<string, string>;
  marqueeMode: "rect" | "ellipse";
  lassoMode: "free" | "polygon";
  shapeType: ShapeType;
  selectionMode: SelectionMode;
  feather: number;
  antiAlias: boolean;
  marqueeStyle: MarqueeStyle;
  marqueeWidth: number;
  marqueeHeight: number;
};

const fallback: ToolPrefs = {
  picks: {},
  marqueeMode: "rect",
  lassoMode: "free",
  shapeType: "rect",
  selectionMode: "new",
  feather: 0,
  antiAlias: true,
  marqueeStyle: "free",
  marqueeWidth: 64,
  marqueeHeight: 64,
};

function canStore() {
  return typeof window !== "undefined" && typeof localStorage !== "undefined";
}

export function readToolPrefs(): ToolPrefs {
  if (!canStore()) return { ...fallback, picks: {} };
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...fallback, picks: {} };
    const parsed = JSON.parse(raw) as Partial<ToolPrefs>;
    return {
      ...fallback,
      ...parsed,
      picks: parsed.picks && typeof parsed.picks === "object" ? parsed.picks : {},
      feather: Math.max(0, Math.min(250, Number(parsed.feather) || 0)),
      antiAlias: parsed.antiAlias !== false,
      selectionMode:
        parsed.selectionMode === "add" ||
        parsed.selectionMode === "subtract" ||
        parsed.selectionMode === "intersect" ||
        parsed.selectionMode === "exclude"
          ? parsed.selectionMode
          : "new",
      marqueeWidth: Math.max(1, Number(parsed.marqueeWidth) || 64),
      marqueeHeight: Math.max(1, Number(parsed.marqueeHeight) || 64),
    };
  } catch {
    return { ...fallback, picks: {} };
  }
}

export function writeToolPrefs(partial: Partial<ToolPrefs>) {
  if (!canStore()) return;
  const next = { ...readToolPrefs(), ...partial, picks: { ...readToolPrefs().picks, ...partial.picks } };
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* private mode */
  }
}

export function rememberGroupPick(groupId: string, pickId: string) {
  writeToolPrefs({ picks: { [groupId]: pickId } });
}
