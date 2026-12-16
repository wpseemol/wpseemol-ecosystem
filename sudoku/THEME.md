# Sudoku — Theme

This app follows the **wpseemol** design system documented at the monorepo root:

→ [`../THEME.md`](../THEME.md) → [`../wpseemol/src/app/globals.css`](../wpseemol/src/app/globals.css)

## Tokens used here

| Role | Token / value |
|------|----------------|
| Brand | `--brand-500` `#1b63ff` (Signal Blue) |
| Background | `--c-bg` light `#eef2fa` / dark `#07090f` |
| Elevated | `--c-elev` |
| Surface | `--c-surface` |
| Text | `--c-text` / `--c-muted` |
| Danger (mistakes) | `--danger` `#d6455d` |
| Signal (success) | `--signal` `#2f9e6b` |
| Display font | Bricolage Grotesque |
| Body font | Manrope |
| Mono | JetBrains Mono |

## Sudoku UI rules

- Prefer **dark** as the default board atmosphere (navy-black workspace); light mode still supported via theme toggle.
- Board cells use elevated surfaces with brand highlights for active row/col/box.
- Mistake counter uses `--danger`; solved / first-solver badges use `--brand` + `--signal`.
- No purple-gradient “AI slop” themes — solid Signal Blue only.
