# Online Photoshop

Browser-based multi-layer **photo & graphic editor** for the wpseemol ecosystem.

- **Stack:** Next.js App Router, React, TypeScript, Tailwind CSS v4, GSAP, custom canvas engine, Zustand
- **Theme:** Shared wpseemol tokens (`THEME.md` / Signal Blue, Bricolage + Manrope + JetBrains Mono)
- **Port:** `3005` locally · intended host `https://photoshop.wpseemol.site`

## Screens

1. **Start Hub** — open files, dropzone, templates, format badges, 300px ad sidebar  
2. **New Project modal** — presets, template gallery, document settings  
3. **Editor workspace** — tools, layers, history, filters, export

## Dev

```bash
# from monorepo root
pnpm install
pnpm dev:photoshop
# or
pnpm --filter online-photoshop dev
```

Copy `.env.dev.example` → `.env.dev` and paste `NEXT_PUBLIC_API_PUBLIC_KEY` from `pnpm --filter backend-api print-api-keys` (wpseemol line until a dedicated AppLevel exists).

## Architecture

| Path | Role |
|------|------|
| `src/types/editor.ts` | Layer, Document, Tool types |
| `src/store/useEditorStore.ts` | Documents, tools, undo/redo |
| `src/engine/` | Compositing, filters, raster tools |
| `src/components/editor/` | Hub, modal, toolbar, canvas, panels |

Auth Account button uses shared Google OAuth (`level=wpseemol`).
