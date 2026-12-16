# wpseemol Theme

Canonical design system for the portfolio and sibling apps (locate, tic-tac-toe, social, sudoku, online-photoshop).

Live CSS: [`src/app/globals.css`](./src/app/globals.css)

## Color profiles

### Brand — Signal Blue (solid, not purple)

| Step | Hex |
|------|-----|
| 50–200 | `#ecf2ff` … `#b3c9ff` |
| **500 (primary)** | `#1b63ff` |
| 600–950 | `#0b4ae6` … `#071640` |

- **Signal (success):** `#2f9e6b`
- **Danger:** `#d6455d`
- No cyan glow accents; secondary stays in the blue family.

### Light

- bg `#eef2fa` · elev `#ffffff` · surface `#f5f8fe`
- text `#0a1020` · muted `#56658a`

### Dark

- bg `#07090f` · elev `#0c1018` · surface `#121826`
- text `#e8ecf4` · muted `#8b93a7`

Toggle via `.dark` on `<html>` (class-based).

## Typography

| Role | Family |
|------|--------|
| Display / headlines | **Bricolage Grotesque** |
| Body | **Manrope** |
| Mono / labels | **JetBrains Mono** |

## Interaction

- FlairButton: circular hover fill + opposite label ink (see globals `.button` / `.button__flair`).
- Easing: `--ease-fluid` / `--ease-snap`.
- Focus rings use brand-500.
- Prefer intentional GSAP motion over decorative noise.
