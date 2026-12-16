# wpseemol — theme, color, type & interaction

Source of truth for visual design when building tools, pages, or UI that must match [wpseemol.site](https://wpseemol.site) / [www.wpseemol.site](https://www.wpseemol.site).

**Live tokens:** `src/app/globals.css`  
**Theme switch:** class `.dark` on `<html>` via `ThemeProvider` / `ThemeToggle` (not `prefers-color-scheme` alone)  
Prefer CSS variables / Tailwind theme classes over hard-coded hex in new UI.

---

## Naming note

| File | Use for |
|------|---------|
| **`THEME.md`** (this file) | Colors (light + dark), fonts, buttons, motion, layout |
| **`profile.md`** (optional) | Person, bio, SEO names, contact, stack — from `data/site.json` |

---

## Brand rules

- **Solid colors only** — no gradient fills as brand surfaces.
- Primary is **Signal Blue** `#1b63ff` — deliberately not Tailwind’s default `#3B82F6`.
- Secondary accent stays in the **same blue family** (no cyan / purple glow accent).
- **`--signal` green** = availability / “open” / success only — never decoration.
- **`--danger`** = errors only — never brand.
- Light and dark share the **same brand scale**; only surface / ink / flair invert.

---

## Color profile — brand scale (shared)

| Token | Hex | Role |
|-------|-----|------|
| `--brand-50` | `#ecf2ff` | Lightest tint |
| `--brand-100` | `#d8e4ff` | Soft fill |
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
|-------|-----|------|
| `--signal` | `#2f9e6b` | Available / open / success |
| `--danger` | `#d6455d` | Errors |

---

## Color profile — light

Default (`:root`). Cool blue paper. `color-scheme: light`.

| Token | Hex / value | Tailwind / meaning |
|-------|-------------|--------------------|
| `--c-bg` | `#eef2fa` | `bg-ink` page background |
| `--c-elev` | `#ffffff` | `bg-elev` cards / raised |
| `--c-surface` | `#f5f8fe` | `bg-surface` soft panels |
| `--c-text` | `#0a1020` | `text-body` |
| `--c-muted` | `#56658a` | `text-muted` |
| `--c-line` + alpha | `10 16 32` / `0.13` | `border-line` |
| `--c-brand-ink` | `--brand-700` | `text-brand-ink` |
| `--button-flair` | `#000000` | Circular hover fill |
| `--button-flair-ink` | `#ffffff` | Label on flair fill |
| `--button-flair-on-brand` | `#ffffff` | Label on primary CTA flair |

---

## Color profile — dark

`.dark` on `<html>`. Navy-black with a blue cast. `color-scheme: dark`.

| Token | Hex / value | Tailwind / meaning |
|-------|-------------|--------------------|
| `--c-bg` | `#07090f` | `bg-ink` |
| `--c-elev` | `#0c1018` | `bg-elev` |
| `--c-surface` | `#121826` | `bg-surface` |
| `--c-text` | `#e8ecf4` | `text-body` |
| `--c-muted` | `#8b93a7` | `text-muted` |
| `--c-line` + alpha | `255 255 255` / `0.1` | `border-line` |
| `--c-brand-ink` | `--brand-300` | `text-brand-ink` |
| `--button-flair` | `#ffffff` | Circular hover fill |
| `--button-flair-ink` | `#000000` | Label on flair fill |
| `--button-flair-on-brand` | `#ffffff` | Label on primary CTA flair |

Footer plate / wordmark hole use solid **`#000000`** (`bg-black`) so the oversized `wpSeemol` mark matches the plate in both themes.

### Light ↔ dark consistency checklist

- Surfaces: always `bg-ink` / `bg-elev` / `bg-surface` — never raw `#fff` / `#000` for page chrome.
- Text: `text-body` / `text-muted` / `text-brand-ink`.
- Borders: `border-line`.
- Buttons: use `FlairButton` + `--button-flair*` tokens so hover inverts correctly.
- Code / terminal UI: dark elev surfaces are OK in both themes when the piece is intentionally “editor chrome” (e.g. hero console).

---

## Typography (site-wide consistency)

| Role | Family | CSS var | Tailwind | Where |
|------|--------|---------|----------|--------|
| Display / headings | **Bricolage Grotesque** | `--font-display` | `font-display` | H1–H3, hero, section titles |
| Body | **Manrope** | `--font-body` | `font-sans` (default) | Paragraphs, UI copy, forms |
| Mono / system | **JetBrains Mono** | `--font-mono` | `font-mono` | Labels, chips, code, terminal, nav meta |

Loaded from Google Fonts (`src/app/layout.tsx`). Do **not** introduce Inter, Roboto, Arial, or system-only stacks for marketing UI.

### Text scale & patterns

| Pattern | Classes / notes |
|---------|-----------------|
| Hero / section title | `font-display`, large clamp sizes, tight leading (`leading-none` / `~0.98`) |
| Accent word in headline | `grad-text` (solid brand emphasis — not a rainbow gradient fill) |
| Body copy | Manrope, `text-body` / `text-muted`, often `text-[15px]` → `sm:text-base` |
| Eyebrow / chip / meta | `font-mono text-2xs uppercase tracking-[0.12em]`–`[0.18em] text-muted` |
| Extra-small mono | `--text-2xs` → `0.6875rem` / `text-2xs` |
| Code / terminal | `font-mono`, elev / near-black editor surfaces, brand caret |

### Voice (for generated UI copy)

- First person or direct: clear, technical, short.
- Prefer product language over fluff.
- Official name: **Seemol Chakroborti**; handle **wpseemol** / **wpSeemol**.

---

## Buttons & flair animation

Primary interactive CTA component: **`FlairButton`** (`src/components/FlairButton.tsx`).

Inspired by GSAP `button__flair` — a circular fill expands from the pointer on hover.

### Variants

| Variant | Look | Typical use |
|---------|------|-------------|
| `primary` | Solid brand (`bg-brand-500` → hover via flair) | Hire / main CTA |
| `ghost` / `stroke` | Transparent / outline; flair fill from `--button-flair` | Secondary links |
| `solid` | Filled surface variant | Dense UI |

### Motion spec (must stay consistent)

| Event | Behavior | Timing |
|-------|----------|--------|
| `mouseenter` | Flair `scale: 0 → 1` from pointer | `0.4s` · `power2.out` |
| `mousemove` | Flair follows pointer (`xPercent` / `yPercent`) | `0.4s` · `power2` |
| `mouseleave` | Flair exits toward leave edge, `scale → 0` | `0.3s` · `power2.out` |

### Theme-aware flair colors

| Mode | Fill (`--button-flair`) | Label on fill (`--button-flair-ink`) |
|------|-------------------------|-------------------------------------|
| Light | Black | White |
| Dark | White | Black |
| On brand CTA | (fill still theme) | `--button-flair-on-brand` → white |

### Rules

- **Do** use `FlairButton` for site CTAs (nav, hero, footer, forms submit where flair fits).
- **Do** keep hover animation; skip it when `prefers-reduced-motion: reduce` or `hover: none` (already gated in component).
- **Don’t** invent a second hover language (glow rings, purple washes, bounce scales) for primary CTAs.
- **Don’t** hard-code flair hex — override only via `flairColor` when the surface is special (e.g. footer on black).

Plain `<button>` is fine for icon toggles / destructive / dense admin controls — then use theme borders + `text-body`, no competing flair.

---

## Interactive motion (site-wide)

Named easings in `@theme`:

| Token | Value | Use |
|-------|-------|-----|
| `--ease-fluid` | `cubic-bezier(0.16, 1, 0.3, 1)` | Reveals, soft entrances |
| `--ease-snap` | `cubic-bezier(0.36, 0, 0.06, 1)` | Snappy UI feedback |

### Built-in animations (`globals.css`)

| Class / token | Role |
|---------------|------|
| `animate-caret` | Editor / console caret blink |
| `animate-pulse-dot` | Availability pulse |
| `animate-floaty` / `animate-float-badge` | Light ambient float |
| `animate-spin-slow` | Slow decorative spin |

### Interaction principles

1. **Presence, not noise** — 2–3 intentional motions per viewport; no constant particle spam.
2. **Pointer-driven** — flair buttons, subtle tilt (e.g. hero console) only when `hover: fine`.
3. **Scroll reveals** — `Reveal` / `LoadIn` / `SplitReveal` with `--ease-fluid`; respect reduced motion (instant or opacity-only).
4. **Theme toggle** — swap tokens only; no full-page flash if avoidable.
5. Always respect **`prefers-reduced-motion: reduce`**.

---

## Layout tokens

| Token | Value | Use |
|-------|-------|-----|
| `--container-shell` | `100rem` | `.shell` max width |
| Shell padding | `px-5` → `xl:px-14` | Near full-bleed |
| `--container-prose` | `72ch` | Long reading width |
| `--radius-card` | `1.125rem` | Cards / media |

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

## Do / don’t for new tools & pages

**Do**

- Use theme tokens so **light and dark** stay in sync.
- Keep fonts to the three families above — display / body / mono.
- Use `FlairButton` + documented flair timing for primary site actions.
- Use mono + uppercase tracking for labels, chips, and “system” UI.
- Keep primary actions Signal Blue; available state in `--signal`.

**Don’t**

- Invent purple/indigo marketing gradients or cream/terracotta defaults.
- Use green except for availability/success signal.
- Hard-code light-only grays that break in `.dark`.
- Mix random button hover effects next to flair CTAs.
- Swap in Inter / system UI fonts for marketing surfaces.
