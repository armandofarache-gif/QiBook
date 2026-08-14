---
name: qibook-design
description: >-
  Use when designing, building, or reviewing any QiBook user interface (admin-web
  Next.js, mobile Flutter, or HTML prototypes). Defines the QiBook visual
  language: a calm, Hebrew-first, RTL, WCAG-AA design inspired by traditional
  Chinese medicine — "Qi teal" on warm "stone" neutrals with a restrained sand
  accent, quiet Chinese-medicine motifs (seal/印章 mark, enso stroke, five-element
  dots), generous whitespace, and no clinical/medical imagery. USE FOR: creating
  screens/components, choosing colors/typography/spacing, applying tokens,
  building layouts, RTL/accessibility decisions. Always source visual values from
  packages/ui-tokens (single source of truth).
---

# QiBook Design Skill

QiBook is an appointment system for a private **Chinese medicine** clinic in
**Israel**. Every surface is **Hebrew-first and RTL by default**, calm and
professional, and accessible (WCAG 2.1 AA). The Chinese-medicine character is
conveyed through **atmosphere and restraint**, never through clinical or
literal medical imagery.

## Non-negotiables

1. **Hebrew-first + RTL.** `dir="rtl"`, `lang="he"`. Use CSS logical properties
   (`margin-inline-start`, `padding-inline-end`, `inset-inline`, `border-inline-*`)
   — never left/right. Latin/numerals fall back gracefully.
2. **Tokens are the single source of truth.** Import from `@qibook/ui-tokens`
   (`packages/ui-tokens/src/index.ts`). Never hard-code hex, spacing, radius, or
   shadow values in components — reference the `--qb-*` CSS variables or the
   token objects. If a value is missing, add it to the token package first.
3. **WCAG 2.1 AA.** ≥4.5:1 body text contrast, ≥3:1 large text/UI. Visible
   `:focus-visible` ring (`--qb-shadow-focus`). Minimum 44px touch targets.
   Respect `prefers-reduced-motion`.
4. **No medical/clinical imagery or claims.** No needles, herbs-as-medicine,
   anatomy, or "healing" promises. Calm, clean, trustworthy.

## Brand feeling

Calm • clean • professional • unhurried. A quiet teahouse, not a hospital.
Balance and flow ("Qi") expressed through soft surfaces, breathing room, and a
single confident accent color.

## Color

Full ramps live in `@qibook/ui-tokens`. Use **semantic roles**, not raw ramps.

| Role | Token / CSS var | Value | Use |
|------|-----------------|-------|-----|
| Brand (Qi teal) | `colors.brand` / `--qb-color-brand` | `#1F7A6C` | Primary CTAs, active nav, brand |
| Brand strong | `colors.brandStrong` / `--qb-color-brand-strong` | `#124E45` | App bar, headings on teal |
| Brand soft | `colors.brandSoft` / `--qb-color-brand-soft` | `#ECF6F4` | Active tints, info surfaces |
| Background | `--qb-color-background` | `#FAF9F6` | Warm "stone" page base |
| Surface | `--qb-color-surface` | `#FFFFFF` | Cards, panels |
| Border | `--qb-color-border` | `#D5CFC2` | Dividers, card edges |
| Text | `--qb-color-text` | `#332E24` | Body |
| Text muted | `--qb-color-text-muted` | `#6B6252` | Secondary |
| Sand accent | `palette.accent[400]` | `#C98A2B` | Sparingly: seals, highlights — **never** a primary CTA |
| success / warning / danger | `--qb-color-*` | — | Status only |

Guidance: teal carries meaning and action; stone carries everything else; sand
is a rare warm spark (a seal, a highlight, a "recommended" tag). Keep large
fills neutral — let whitespace do the work.

## Typography

- **Display / headings:** Rubik (`typography.fontFamily.display`).
- **Body / UI:** Assistant (`typography.fontFamily.sans`) — excellent Hebrew.
- **Tabular data** (times, IDs, counts): IBM Plex Mono (`...mono`) with
  `font-variant-numeric: tabular-nums`.
- Load via Google Fonts (Assistant 400–700, Rubik 500–700). Use the type scale
  (`typography.fontSize`) — do not invent sizes.

## Space, shape, elevation, motion

- **Spacing:** 4px scale (`spacing`). Prefer generous padding; calm = space.
- **Radius:** `radius.md` (10px) default cards, `radius.lg` (14px) panels,
  `radius.pill` for chips/segmented controls.
- **Shadow:** soft, low-contrast (`shadow.sm/md/lg`). Never harsh.
- **Motion:** subtle, `motion.duration.base` (200ms), standard easing; disable
  under reduced motion.

## Chinese-medicine motifs (quiet, optional, decorative only)

Use at most one or two per screen, low-contrast, never load-bearing for meaning:

- **Seal / 印章 mark:** a small rounded-square "chop" as the logo container or a
  section marker, in teal or sand. Evokes a signature/stamp of trust.
- **Enso stroke:** a single hand-drawn circle/brush arc as a hero backdrop or
  empty-state illustration (very low opacity).
- **Five-element dots:** a row of five small dots (one accent, four neutral) as a
  divider or progress rhythm — a nod to Wu Xing, read simply as decoration.
- **Balance line:** a thin centered rule or gentle gradient suggesting flow.

Keep motifs abstract, monochromatic, and subordinate to content. Decoration
must be `aria-hidden` and never the sole carrier of information.

## RTL & accessibility checklist

- `dir="rtl"` at the document root; logical CSS properties everywhere.
- Icons that imply direction (back/forward, chevrons) must mirror in RTL.
- Every interactive element: keyboard reachable, visible focus ring, 44px min.
- Color is never the only signal (pair with text/icon).
- Label form fields; associate errors via `aria-describedby`.
- Tables use real `<th scope>`; landmarks (`header/nav/main`) present.

## Applying to admin-web (Next.js)

- Inject tokens once as `:root` CSS variables (from `cssVariables()` in
  `@qibook/ui-tokens`) in the global stylesheet; components read `var(--qb-*)`.
- `<html lang="he" dir="rtl">` in the root layout; load Rubik + Assistant.
- Layout: fixed brand app bar (teal `brandStrong`) + right-anchored nav rail
  (RTL) + calm stone content stage. Cards on white surfaces with soft shadows.
- Data-dense views (calendar, tables) stay quiet: hairline borders, tabular
  numerals, teal only for state and action.

## Do / Don't

- **Do** lead with whitespace and one clear primary action per view.
- **Do** keep the sand accent rare and intentional.
- **Don't** use gradients-as-brand, drop shadows that shout, or more than one
  motif per screen.
- **Don't** hard-code colors/spacing — reference tokens.
- **Don't** introduce medical/clinical imagery.
