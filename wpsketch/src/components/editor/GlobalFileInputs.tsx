"use client";

import { useEditorStore } from "@/store/useEditorStore";

const IMAGE_RE = /\.(png|jpe?g|webp|svg|gif|bmp)$/i;
const isImage = (f: File) => f.type.startsWith("image/") || IMAGE_RE.test(f.name);

/** Hidden pickers behind File → Open… / Open & Place… (Ctrl+O), usable from any screen. */
export function GlobalFileInputs() {
  const openImageFile = useEditorStore((s) => s.openImageFile);
  const openProjectJson = useEditorStore((s) => s.openProjectJson);
  const placeImageFile = useEditorStore((s) => s.placeImageFile);
  const ensureEditorOpen = useEditorStore((s) => s.ensureEditorOpen);

  const openFiles = async (files: File[]) => {
    for (const file of files) {
      if (/\.(json|wppsd)$/i.test(file.name)) await openProjectJson(file);
      else if (isImage(file)) await openImageFile(file);
    }
  };

  const placeFiles = async (files: File[]) => {
    ensureEditorOpen();
    for (const file of files.filter(isImage)) await placeImageFile(file);
  };

  return (
    <>
      <input
        id="ps-global-open-input"
        type="file"
        accept="image/*,.json,.wppsd,.svg"
        multiple
        className="hidden"
        onChange={(e) => {
          void openFiles(Array.from(e.target.files ?? []));
          e.target.value = "";
        }}
      />
      <input
        id="ps-global-place-input"
        type="file"
        accept="image/*,.svg"
        multiple
        className="hidden"
        onChange={(e) => {
          void placeFiles(Array.from(e.target.files ?? []));
          e.target.value = "";
        }}
      />
    </>
  );
}
