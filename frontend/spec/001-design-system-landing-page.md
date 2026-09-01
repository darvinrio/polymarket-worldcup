# Spec 001 — Design system, theming & landing page

**Status:** Complete — pending human final commit
**Commits:** Human only. Commit reference column is filled in by the human after each review.
**Created:** 2026-09-01

---

## Overall task

Recreate the boxy, flat, chip-scattered feel of https://careers.polymarket.com/ as a
**grayscale-first design system** for the Polymarket Explorer PoC, then ship a static
landing page at `/` whose only job is to funnel visitors to the KPI dashboard
(moved to `/dashboard`).

Context:

- Data-heavy UI → grayscale chrome; color is reserved for chart series and semantic flags.
- Single minimal accent: `#DE5E5F` (replaces Polymarket blue's role).
- Typography: Merriweather (non-negotiable) for display + Inter for UI/body/data.
- Landing page has **no** feature sections — hero + CTA only.
- Hero chips are static decorative World Cup 2026 odds; landing page is zero client JS.
- The dashboard is a PoC explorer for Polymarket built from raw onchain data,
  independent of the Polymarket API. Data currently covers World Cup 2026 only.

## Adjacent tasks (out of scope for this spec)

- Full dashboard chrome restyle to the design system (cards, typography, spacing) —
  this spec only applies the chart palette + shared header to the dashboard.
- Live market-odds chips fetched from the backend.
- Favicon / OG image refresh to match the new accent.
- Mobile chip-density tuning for the landing hero.
- `prefers-reduced-motion` audit beyond the basics documented in DESIGN.md.
- Production `/api` reverse proxy (already documented in frontend/AGENTS.md).

## TODO

| #   | Task                                                                                                                           | Commit                      |
| --- | ------------------------------------------------------------------------------------------------------------------------------ | --------------------------- |
| 1   | Design framework doc `frontend/DESIGN.md`                                                                                      | `4f58437`                   |
| 2   | `src/styles/theme.css` tokens (light/dark), `global.css` imports it, font packages via bun                                     | `171640c` / `8d93ced` (fmt) |
| 3   | Dark toggle: `ThemeToggle.astro`, FOUC guard script, `BaseLayout.astro` (head + shared header)                                 | `bdcb52c`                   |
| 4   | Landing page: rewrite `src/pages/index.astro`                                                                                  | `bdcb52c`                   |
| 5   | Dashboard to `src/pages/dashboard.astro` (move: `bdcb52c`); chart palette via CSS vars (`dashboard.ts`, `TimeSeriesChart.tsx`) | `9913c32`                   |
| 6   | Verification pass (typecheck, format, build, visual light/dark)                                                                | pending final commit        |

Execution is section by section; after each section the human reviews and commits
before the next section starts.

## Key constants

### Accent

| Token        | Light                  | Dark                     |
| ------------ | ---------------------- | ------------------------ |
| accent       | `#DE5E5F`              | `#E87A7B`                |
| accent-hover | `#C94F50`              | `#F09192`                |
| accent-soft  | `rgba(222,94,95,0.10)` | `rgba(232,122,123,0.16)` |

Accent budget: CTA, one highlighted headline word, active/focus affordances. ~≤5% of any view.

### Chart palette (constant across light/dark)

| Token   | Hex       | Assigned series                    |
| ------- | --------- | ---------------------------------- |
| chart-1 | `#EF476F` | DAU line, Volume USD line          |
| chart-2 | `#FFD166` | Total users area                   |
| chart-3 | `#06D6A0` | New users bars, Volume shares line |
| chart-4 | `#118AB2` | Returning users bars               |

Chart grid/axis grays swap per mode: grid `#e5e5e5` → `#262626`; axis `#737373` → `#a3a3a3`.

### Neutrals (semantic tokens)

| Token     | Light     | Dark      |
| --------- | --------- | --------- |
| page      | `#FAFAFA` | `#0A0A0A` |
| surface   | `#FFFFFF` | `#171717` |
| border    | `#E5E5E5` | `#262626` |
| ink       | `#171717` | `#FAFAFA` |
| ink-muted | `#525252` | `#A3A3A3` |
| ink-faint | `#A3A3A3` | `#737373` |

### Fonts

- Display: Merriweather 700 (fallback Georgia, serif) — headlines only.
- Sans: Inter Variable 400/500/600 (fallback system-ui) — UI, body, data.
- All data figures use tabular numerals.

### Routes, storage, endpoints

- `/` → landing page (new), `/dashboard` → KPI dashboard (moved from `/`).
- Dark mode: `<html class="dark">`, persisted in `localStorage` key `pm-theme`,
  default = system `prefers-color-scheme`, FOUC guard inline in `<head>`.
- Backend endpoint unchanged: `GET /api/daily_kpi` (proxied to `http://localhost:8000`).

### Landing content draft

- Kicker: `POLYMARKET EXPLORER · POC`
- Headline (Merriweather, one word accented): "See the market's **onchain** signal."
- Subline: "A PoC explorer for Polymarket markets, rebuilt from raw onchain data —
  currently covering World Cup 2026. Independent of the Polymarket API."
- CTA (accent pill): "Open the dashboard" → `/dashboard`
- Chips (decorative, grayscale + one accent): e.g. `BRAZIL 22% CHANCE`, `ARGENTINA 14%`,
  `YES`, `NO`, `78% CHANCE`, `SPAIN 16%`, `FINAL`, `GROUP STAGE`.

## Verification checklist

- [x] `bunx astro check` passes (0 errors / warnings / hints)
- [x] `bun format:check` clean
- [x] `bun run build` succeeds (2 pages)
- [x] Landing page ships no client-side framework JS (`astro-island` only on /dashboard)
- [x] FOUC guard inline in `<head>` on both pages; toggle markup + script present on both
- [x] Fonts emitted (Inter Variable + Merriweather 700 woff2); chart vars present in built CSS
- [x] Charts render with the new palette in both modes (human visual pass)
- [x] Toggle persists across reload; no FOUC (human visual pass)
