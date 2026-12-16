# wpseemol — theme, color & type

Source of truth for visual design when building more tools, pages, or UI that must match [wpseemol.site](https://wpseemol.site).

Live tokens live in `src/app/globals.css`. Prefer CSS variables / Tailwind theme classes over hard-coded hex in new UI.

---

## Naming note

| File | Use for |
|------|---------|
| **`THEME.md`** (this file) | Colors, light/dark, fonts, text styles, layout radii |
| **`profile.md`** (optional next) | Person, bio, SEO name variants, contact, stack — from `data/site.json` |

`profile.md` is a good name for **identity / tooling briefs**. For **color + type only**, `THEME.md` stays clearer.

---

## Brand rules

- **Solid colors only** — no gradient fills as brand surfaces.
- Primary is **Signal Blue** `#1b63ff` — deliberately not Tailwind’s default `#3B82F6`.
- Secondary accent stays in the **same blue family** (no cyan glow accent).
- **`--signal` green** = availability / “open” only — never decoration.
- **`--danger`** = errors only — never brand.

---

## Color — brand scale

| Token | Hex | Role |
|-------|-----|------|
| `--brand-50` | `#ecf2ff` | Lightest tint |
| `--brand-100` | `#d8e4ff` | |
| `--brand-200` | `#b3c9ff` | |
| `--brand-300` | `#85a6ff` | Dark-mode brand ink |
| `--brand-400` | `#4f80ff` | Accent mid |
| **`--brand-500` / `--brand`** | **`#1b63ff`** | **Primary** |
| `--brand-600` | `#0b4ae6` | Hover / solid CTA |
| `--brand-700` | `#0a39b4` | Light-mode brand ink |
| `--brand-800` | `#0c2e8a` | |
| `--brand-900` | `#0e2a6b` | |
| `--brand-950` | `#071640` | Deepest |

### Accent (same family)

| Token | Hex |
|-------|-----|
| `--accent-300` | `#7aa2ff` |
| `--accent-400` | `#4f80ff` |
| `--accent-500` | `#1b63ff` |
| `--accent-600` | `#0b4ae6` |

### Status

| Token | Hex | Use |
|-------|-----|-----|
| `--signal` | `#2f9e6b` | Available / open |
| `--danger` | `#d6455d` | Errors |

---

## Color — light theme

Default (`:root`), cool blue paper.

| Token | Hex / value | Tailwind / meaning |
|-------|-------------|--------------------|
| `--c-bg` | `#eef2fa` | `bg-ink` page background |
| `--c-elev` | `#ffffff` | `bg-elev` cards / raised |
| `--c-surface` | `#f5f8fe` | `bg-surface` soft panels |
| `--c-text` | `#0a1020` | `text-body` |
| `--c-muted` | `#56658a` | `text-muted` |
| Line | `rgb(10 16 32 / 0.13)` | `border` / `border-line` |
| Brand on surface | `--brand-700` | `text-brand-ink` |

`color-scheme: light`

---

## Color — dark theme

`.dark` on `<html>` (class-based, not `prefers-color-scheme` alone).

| Token | Hex / value | Tailwind / meaning |
|-------|-------------|--------------------|
| `--c-bg` | `#07090f` | `bg-ink` navy-black |
| `--c-elev` | `#0c1018` | `bg-elev` |
| `--c-surface` | `#121826` | `bg-surface` |
| `--c-text` | `#e8ecf4` | `text-body` |
| `--c-muted` | `#8b93a7` | `text-muted` |
| Line | `rgb(255 255 255 / 0.1)` | borders |
| Brand on surface | `--brand-300` | `text-brand-ink` |

`color-scheme: dark`

Footer plate / wordmark hole use solid **`#000000`** (`bg-black`) so the oversized `wpSeemol` mark matches the plate.

---

## Typography

| Role | Family | CSS var | Tailwind |
|------|--------|---------|----------|
| Display / headings | **Bricolage Grotesque** | `--font-display` | `font-display` |
| Body | **Manrope** | `--font-body` | `font-sans` (default body) |
| Mono / labels / code | **JetBrains Mono** | `--font-mono` | `font-mono` |

Loaded from Google Fonts (see `src/app/layout.tsx`).

### Text scale & patterns

| Pattern | Classes / notes |
|---------|-----------------|
| Hero / section title | `font-display`, large clamp sizes, tight leading (`leading-none` / `~0.98`) |
| Accent word in headline | `grad-text` (brand-colored emphasis; solid brand, not a rainbow gradient fill) |
| Body copy | Manrope, `text-body` / `text-muted`, often `text-[15px]` → `sm:text-base` |
| Eyebrow / chip / meta | `font-mono text-2xs uppercase tracking-[0.12em]`–`[0.18em] text-muted` |
| Extra-small mono | `--text-2xs` → `0.6875rem` / `text-2xs` |
| Code / terminal UI | `font-mono`, dark elev surfaces |

### Voice (for generated UI copy)

- First person or direct: clear, technical, short.
- Prefer product language over fluff.
- Official name: **Seemol Chakroborti**; handle **wpseemol** / **wpSeemol**.

---

## Layout tokens

| Token | Value | Use |
|-------|-------|-----|
| `--container-shell` | `100rem` | `.shell` max width |
| Shell padding | `px-5` → `xl:px-14` | Near full-bleed |
| `--container-prose` | `72ch` | Long reading width |
| `--radius-card` | `1.125rem` | Cards / media |

### Motion

| Token | Value |
|-------|-------|
| `--ease-fluid` | `cubic-bezier(0.16, 1, 0.3, 1)` |
| `--ease-snap` | `cubic-bezier(0.36, 0, 0.06, 1)` |

Respect `prefers-reduced-motion: reduce`.

---

## Tailwind quick map

```txt
bg-ink / text-body / text-muted / bg-elev / bg-surface / border-line
bg-brand-500 / text-brand-ink / bg-brand-600
text-signal / text-danger
font-display / font-sans / font-mono
max-w-shell / rounded-card
```

Change `--brand` (and the scale) in `globals.css`; downstream utilities re-tint logo, focus, selection, scrollbar.

---

## Do / don’t for new tools

**Do**

- Use theme tokens (`bg-ink`, `text-muted`, `brand-*`) so light/dark stay in sync.
- Keep primary actions Signal Blue; available state in `--signal`.
- Use mono + uppercase tracking for labels, chips, and “system” UI.

**Don’t**

- Invent purple/indigo marketing gradients or cream/terracotta defaults.
- Use green except for availability/success signal.
- Hard-code light-only grays that break in `.dark`.
