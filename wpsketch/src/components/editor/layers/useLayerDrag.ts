"use client";

import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { blockIds, type DropPosition } from "@/engine/layerTree";
import { useEditorStore } from "@/store/useEditorStore";
import type { Layer } from "@/types/editor";

export type DropTarget = { id: string; pos: DropPosition };

const START_DISTANCE = 4;
const EDGE = 28;

/**
 * Pointer-based drag & drop for the Layers panel (mouse + touch).
 * Rows carry `data-layer-id`; the hook works out above / below / inside from the pointer's spot in the row.
 */
export function useLayerDrag(layers: Layer[], picked: string[], listRef: React.RefObject<HTMLElement | null>) {
  const [dragId, setDragId] = useState<string | null>(null);
  const [target, setTarget] = useState<DropTarget | null>(null);
  const pending = useRef<{ id: string; x: number; y: number } | null>(null);
  const targetRef = useRef<DropTarget | null>(null);
  const dragRef = useRef<string | null>(null);
  const justDropped = useRef(false);
  const layersRef = useRef(layers);
  const pickedRef = useRef(picked);

  useEffect(() => {
    layersRef.current = layers;
    pickedRef.current = picked;
  }, [layers, picked]);

  const findTarget = useCallback(
    (x: number, y: number): DropTarget | null => {
      const id = dragRef.current;
      const list = listRef.current;
      if (!id || !list) return null;
      const all = layersRef.current;
      const moving = pickedRef.current.includes(id) ? pickedRef.current : [id];
      const blocked = new Set(moving.flatMap((m) => blockIds(all, m)));
      const row = document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-layer-id]");

      if (!row || !list.contains(row)) {
        const box = list.getBoundingClientRect();
        if (x < box.left || x > box.right || y < box.top || y > box.bottom) return null;
        const lastRoot = [...all].reverse().find((l) => !l.parentId);
        if (!lastRoot || blocked.has(lastRoot.id)) return null;
        return { id: lastRoot.id, pos: "below" };
      }

      const overId = row.dataset.layerId!;
      if (blocked.has(overId)) return null;
      const over = all.find((l) => l.id === overId);
      if (!over) return null;
      const rect = row.getBoundingClientRect();
      const rel = (y - rect.top) / rect.height;
      if (over.kind === "group") {
        if (rel < 0.28) return { id: overId, pos: "above" };
        const hasOpenChildren = !over.collapsed && all.some((l) => l.parentId === over.id);
        if (rel > 0.72 && !hasOpenChildren) return { id: overId, pos: "below" };
        return { id: overId, pos: "inside" };
      }
      return { id: overId, pos: rel < 0.5 ? "above" : "below" };
    },
    [listRef],
  );

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const p = pending.current;
      if (!p) return;
      if (!dragRef.current) {
        if (Math.hypot(e.clientX - p.x, e.clientY - p.y) < START_DISTANCE) return;
        dragRef.current = p.id;
        setDragId(p.id);
      }
      e.preventDefault();
      const list = listRef.current;
      if (list) {
        const box = list.getBoundingClientRect();
        if (e.clientY < box.top + EDGE) list.scrollTop -= 10;
        else if (e.clientY > box.bottom - EDGE) list.scrollTop += 10;
      }
      const next = findTarget(e.clientX, e.clientY);
      const prev = targetRef.current;
      if (prev?.id !== next?.id || prev?.pos !== next?.pos) {
        targetRef.current = next;
        setTarget(next);
      }
    };
    const onUp = () => {
      const id = dragRef.current;
      const t = targetRef.current;
      if (id && t) useEditorStore.getState().moveLayer(id, t.id, t.pos);
      if (id) {
        justDropped.current = true;
        setTimeout(() => (justDropped.current = false), 0);
      }
      pending.current = null;
      dragRef.current = null;
      targetRef.current = null;
      setDragId(null);
      setTarget(null);
    };
    window.addEventListener("pointermove", onMove, { passive: false });
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
  }, [findTarget, listRef]);

  /** Mouse: press anywhere on the row. Touch: only from the grip, so the list can still scroll. */
  const startDrag = useCallback((id: string, e: ReactPointerEvent, fromGrip = false) => {
    if (e.button !== 0) return;
    if (e.pointerType !== "mouse" && !fromGrip) return;
    pending.current = { id, x: e.clientX, y: e.clientY };
  }, []);

  /** Swallows the click that follows a drop so it doesn't toggle / select. */
  const onClickCapture = useCallback((e: React.MouseEvent) => {
    if (justDropped.current) {
      e.stopPropagation();
      e.preventDefault();
    }
  }, []);

  return { dragId, target, startDrag, onClickCapture };
}
