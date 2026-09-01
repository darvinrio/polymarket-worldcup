# Polymarket Explorer — Design System

The single source of truth for visual design in this frontend. Implementation lives in
`src/styles/theme.css`; this document explains the system, the rules, and the reasoning.
Adjust palette values only in `theme.css` — never inline hex in components.

Inspiration: the boxy, flat, chip-scattered feel of [careers.polymarket.com](https://careers.polymarket.com/),
reinterpreted as a grayscale-first system for a data-heavy UI.

---

## 1. Principles

1. **Color is signal, not decoration.** Grayscale chrome everywhere; hue appears only as
   chart series, semantic flags, or the accent.
2. **One accent, spent carefully.** `#DE5E5F` plays the role Polymarket blue plays on
   their site — CTA, one highlighted word, active affordances. Budget ~≤5% of any view.
3. **Boxy and flat.** Squarish chips and cards, 1px borders, near-flat shadows, pill
   buttons and badges. Soft "pastel" tints become neutral-100/200 surfaces in grayscale.
4. **Data-first typography.** Tabular numerals for every figure; quiet uppercase
   micro-labels; Merriweather carries the editorial voice in headlines.
5. **Calm motion.** 150–200ms ease transitions on hover/focus only.

---

## 2. Color

### 2.1 Neutrals (the chrome)

Semantic tokens — utilities like `bg-page`, `bg-surface`, `text-ink`, `border-border`
resolve to the mode-correct value automatically.

| Token       | Light     | Dark      | Role                                     |
| ----------- | --------- | --------- | ---------------------------------------- |
| `page`      | `#FAFAFA` | `#0A0A0A` | Page background                          |
| `surface`   | `#FFFFFF` | `#171717` | Cards, chips, header                     |
| `border`    | `#E5E5E5` | `#262626` | 1px hairlines, card edges                |
| `ink`       | `#171717` | `#FAFAFA` | Primary text                             |
| `ink-muted` | `#525252` | `#A3A3A3` | Secondary text, descriptions             |
| `ink-faint` | `#A3A3A3` | `#737373` | Tertiary text, axis labels, placeholders |

### 2.2 Accent

| Token          | Light                  | Dark                     |
| -------------- | ---------------------- | ------------------------ |
| `accent`       | `#DE5E5F`              | `#E87A7B`                |
| `accent-hover` | `#C94F50`              | `#F09192`                |
| `accent-soft`  | `rgba(222,94,95,0.10)` | `rgba(232,122,123,0.16)` |

**Allowed uses:** primary CTA (solid pill, white text), exactly one highlighted word in
the hero headline, active/hover/focus affordances, the single accent chip in a cluster.

**Never:** semantic danger (accent is brand, not "error" — errors use semantic red),
chart series, large fills, body text.

### 2.3 Semantic (reserved)

| Meaning  | Token family               | Use                          |
| -------- | -------------------------- | ---------------------------- |
| Warning  | amber (`amber-300/50/900`) | Degraded data, soft warnings |
| Danger   | red (`red-600` family)     | Errors, alerts               |
| Positive | green (`green-600` family) | Success confirmations        |

Reserved for flagging, alerting, and tagging only — never decoration, never charts.

### 2.4 Chart palette

Constant across light and dark (pastels hold up on both). Encodes **series identity,
not semantics** — the yellow does not mean "warning" in a chart.

| Token     | Hex       | Assigned series                    |
| --------- | --------- | ---------------------------------- |
| `chart-1` | `#DE5E5F` | DAU line, Volume USD line          |
| `chart-2` | `#009B6B` | Total users area (soft fill)       |
| `chart-3` | `#5E92DE` | New users bars, Volume shares line |
| `chart-4` | `#F7E1A1` | Returning users bars               |

Grid/axis grays swap per mode: grid `#e5e5e5` → `#262626`, axis text `#737373` → `#a3a3a3`.
Avoid yellow for thin lines on light backgrounds (contrast); `chart-4` is for fills/bars only.

---

## 3. Typography

| Role                | Font                                   | Weight      | Notes                                                   |
| ------------------- | -------------------------------------- | ----------- | ------------------------------------------------------- |
| Display / headlines | Merriweather (fallback Georgia, serif) | 700         | Editorial voice; hero ~44–56px, section titles ~24–28px |
| UI, body, data      | Inter Variable (fallback system-ui)    | 400/500/600 | 14–16px body, 12–13px secondary                         |

Rules:

- **Tabular numerals** (`font-variant-numeric: tabular-nums`) on every data figure,
  table cell, axis label, and chip percentage.
- Micro-labels: 11–12px, weight 600, `uppercase`, `tracking-wide`, `ink-muted`.
- Merriweather never sets data, UI chrome, or body copy — display only.

---

## 4. Shape & surfaces

- **Radii:** pill (`rounded-full`) for buttons and badges; `rounded-md` for chips;
  `rounded-xl` for cards.
- **Borders:** 1px `border` token everywhere; prefer a hairline over a shadow.
- **Shadows:** near-flat (`shadow-xs`/`sm`); never heavy diffuse shadows.
- **Dotted grid:** subtle radial-gradient dot pattern is the decorative hero motif,
  echoing the pixel-mosaic blocks on the careers site.
- **Chip variants** (the signature element):
  - _quiet_ — `surface` bg, `border`, `ink-muted` text
  - _inverted_ — `ink` bg, `page` text (the black chips)
  - _accent_ — `accent` bg, white text (at most one per cluster)
  - _tint_ — `accent-soft` bg, `accent` text (sparingly)

---

## 5. Components

- **Button primary:** accent pill, white text, hover `accent-hover`. One per view.
- **Button secondary:** `surface` bg, `border`, hover border darkens to `ink-faint`.
- **Theme toggle:** bordered square button with sun/moon glyph; top-right of shared header.
- **Card:** `surface` bg, `border`, `rounded-xl`; optional header row with title +
  micro-label description.
- **Market chip:** uppercase, 11–12px, weight 600, tracked; see variants above.

---

## 6. Motion

- 150–200ms ease transitions on hover/focus/active only.
- No parallax, no scroll-jacking, no entrance animation stacks.
- Respect `prefers-reduced-motion`: transitions collapse to near-zero.

---

## 7. Theming architecture

- `src/styles/theme.css` is the **only** place palette values live.
- Raw `--pm-*` custom properties are declared on `:root` (light) and overridden on
  `.dark` (class-based, toggled on `<html>`).
- Tailwind v4 `@theme inline` maps raw vars to utilities (`bg-page`, `text-ink`,
  `text-accent`, `bg-chart-1`, …) so components never touch hex values.
- Dark mode is class-based (`@custom-variant dark`), defaulted from
  `prefers-color-scheme`, overridden and persisted in `localStorage` key `pm-theme`.
  An inline `<head>` script applies the class before first paint (no FOUC).
- **To adjust the palette in the future:** edit the `:root` / `.dark` blocks in
  `theme.css`. Components and docs never need to change.

---

## 8. Non-goals

- Per-series dark-mode chart recolors (palette is mode-constant by design).
- Themes beyond light/dark.
- Decorative animation beyond micro-transitions.
