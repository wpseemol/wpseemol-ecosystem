"use client";

import { useEffect } from "react";
import { readLocalSession, saveLocalSession } from "@/lib/local-session";
import { takePendingDoc } from "@/lib/pending-doc";
import { useEditorStore } from "@/store/useEditorStore";

const SAVE_MS = 400;

let boot: Promise<{ restored: boolean; pendingLogin: boolean }> | null = null;

async function restoreOpenWork() {
  try {
    const pending = await takePendingDoc();
    const session = await readLocalSession();
    const store = useEditorStore.getState();
    if (store.documents.length > 0) return { restored: false, pendingLogin: !!pending };

    if (session) {
      for (const text of session.docs) {
        await useEditorStore.getState().openProjectText(text);
      }
      const docs = useEditorStore.getState().documents;
      const active = docs[Math.min(session.active, docs.length - 1)];
      if (active && active.id !== useEditorStore.getState().activeDocumentId) {
        useEditorStore.getState().setActiveDocument(active.id);
      }
      // Opening clears history, and switching the active tab clears it again.
      if (docs.length > 0 && useEditorStore.getState().history.length === 0) {
        await useEditorStore.getState().pushHistory("Open project");
      }
      return { restored: docs.length > 0, pendingLogin: !!pending };
    }

    if (pending) {
      await useEditorStore.getState().openProjectText(pending);
      return { restored: true, pendingLogin: true };
    }
    return { restored: false, pendingLogin: false };
  } catch {
    return { restored: false, pendingLogin: false };
  }
}

/** Restore the last browser draft once, then keep saving while the editor is open. */
export function useLocalSession(signedIn: boolean) {
  useEffect(() => {
    let cancelled = false;
    let timer = 0;
    let armed = false;

    const saveNow = () => {
      if (!armed) return;
      const s = useEditorStore.getState();
      void saveLocalSession(s.documents, s.activeDocumentId).catch(() => undefined);
    };

    const schedule = () => {
      if (!armed) return;
      window.clearTimeout(timer);
      timer = window.setTimeout(saveNow, SAVE_MS);
    };

    if (!boot) boot = restoreOpenWork();
    void boot.then((result) => {
      if (cancelled) return;
      if (signedIn && result.pendingLogin) useEditorStore.getState().setCloudDialog("save");
      useEditorStore.getState().setSessionReady(true);
      armed = true;
      schedule();
    });

    const unsub = useEditorStore.subscribe((s, prev) => {
      if (
        s.documents !== prev.documents ||
        s.historyIndex !== prev.historyIndex ||
        s.activeDocumentId !== prev.activeDocumentId
      ) {
        schedule();
      }
    });

    const onHide = () => {
      if (document.visibilityState === "hidden") saveNow();
    };
    // Flush the latest canvas. No returnValue — the browser must not show its reload prompt.
    window.addEventListener("pagehide", saveNow);
    window.addEventListener("beforeunload", saveNow);
    document.addEventListener("visibilitychange", onHide);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      unsub();
      window.removeEventListener("pagehide", saveNow);
      window.removeEventListener("beforeunload", saveNow);
      document.removeEventListener("visibilitychange", onHide);
    };
  }, [signedIn]);
}
