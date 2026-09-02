# Spec 003 — Traders PnL page (`/pnl`)

**Status:** Draft — awaiting human review
**Commits:** Human only. Commit reference column is filled in by the human after each review.
**Created:** 2026-09-01

---

## Overall task

Add a **trader PnL page** at `/pnl` to the Polymarket Explorer frontend, exposing the
four user-PnL endpoints the human added to the backend:

1. `GET /api/user_pnl_buckets` — signed power-of-10 PnL buckets → **distribution histogram + CDF**.
2. `GET /api/user_pnl_pie` — coarse gain/loss bands → **donut pie**.
3. `GET /api/user_pnl_ranking` — top and bottom 10 traders by aggregate post-fee PnL → **two ranking tables**.
4. `GET /api/user_pnl` + `GET /api/user_positions_pnl` — single-trader aggregate + per-position PnL →
   **click-to-drill detail panel** opened from a ranking table row.

Context:

- The backend endpoints (`backend/controllers/user_pnl_controller.py`) and the frontend API client
  (`src/lib/api/userPnl.ts`) + types (`src/types/api/userPnl.ts`) **already exist and are committed**
  (`0a904d7` `c38ccbd` `1f6e2d2` `5c41be0`). This spec is frontend UI only — no API code, no new payload shapes.
- The page mirrors the existing KPI dashboard structure: an Astro page shell + a React island
  (`PnlDashboard.tsx`) that fetches through the `/api` dev proxy exactly like `KpiDashboard.tsx`.
- Charts are new d3 components in `src/components/charts/`, following the `TimeSeriesChart`
  pattern (React owns the container, d3 owns the SVG, `useChartSize` for sizing, dark/light via
  `--pm-*` CSS tokens, hover tooltips).
- No page is added to the blog content collection; the page is navigable from the shared header.

## Adjacent tasks (out of scope for this spec)

- Trader search box for arbitrary addresses (drill-in is click-only for now).
- Clickable histogram bars (zoom / band filtering) or clickable pie slices.
- Dedicated trader detail **routes** (`/traders/<address>`); ranking-row drill uses an inline panel.
- PnL time series, live/polling refresh, CSV export, pagination of the top/bottom lists.
- Position-table link-through to an external explorer (CLOB / Polygon).
- Landing-page hero mention of the PnL page.

## TODO

| #   | Task                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Commit                                  |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------- |
| 1   | Shared chart components + format helpers: `BucketHistogramChart.tsx` (histogram + CDF overlay), `PieChart.tsx` (donut), `formatWalletAddress`, `formatSignedUsd`, `formatSignedUsdCompact` in `src/lib/format.ts`. Rendered standalone against static fixture data to review the visual language before wiring data.                                                                                                                                                                                                                                                                                                                                                              | `0c2d272`                               |
| 2   | Ranking table component: `src/components/TraderRankingTable.tsx` — rank, truncated wallet (`title` = full address), PnL, PnL post-fee, position count; clickable rows routed through `onSelectTrader`; tabular numerals, `border-border` hairlines. Rendered standalone with fixture rows for review.                                                                                                                                                                                                                                                                                                                                                                             | `60187f5`                               |
| 3   | Page + island: `src/pages/pnl.astro` shell and `src/components/PnlDashboard.tsx` — parallel fetch of buckets / pie / ranking with an `AbortController`, same amber error box + loading/empty states as `KpiDashboard`; layout: distribution+pie in a left column, ranking cards stacked on the right; add "Dashboard" and "PnL" links to the `BaseLayout.astro` header. Full page review.                                                                                                                                                                                                                                                                                         | `bb37a6a`                               |
| 4   | Drill-in panel: click a ranking row → `fetchUserTotalPnl` + `fetchUserPositionsPnl`; panel shows aggregate stats (PnL, post-fee PnL, position count) + per-position table (`position_key`, truncated `token_id`, invested, realized, resolution payout, fee, PnL post-fee); loading, 404 empty state ("no resolved positions"), and close button. Page re-review including drill-in.                                                                                                                                                                                                                                                                                              | `703ebc7`                               |
| 5   | Verification pass: `bunx astro check`, `bun format`, `bun run build`, visual pass light/dark + mobile, hover tooltips, drill-in with the live backend (`bun dev` + `uv run litestar --app main:app run --reload`).                                                                                                                                                                                                                                                                                                                                                                                                                                                                | `ce09d19` `2c3ca69` `dc77456` `215a448` |
| 6   | Layout rework per review: distribution section moves to the top as a full-width row (histogram + CDF spanning ~2/3 left, pie ~1/3 right); rankings section moves below with the two tables side by side (Top 10 left, Bottom 10 right); drill panel stays last. Wallet cell gets `whitespace-nowrap` so truncated addresses never wrap. Page re-review.                                                                                                                                                                                                                                                                                                                           | `1d16fab`                               |
| 7   | Overflow fix per review: grid/flex items were shrinking-locked at intrinsic content width (grid items default to `min-width: auto`), so ranking cards overflowed the viewport at mobile widths and chart cards stayed pinned at their last-rendered SVG width after a desktop→mobile resize. Add `min-w-0` to every grid item (`ChartCard` figure, `TraderRankingTable` figure, `PnlDashboard` col-span wrapper, `KpiDashboard` section wrappers) so the inner `overflow-x-auto` wrappers scroll instead. Verify: load `/pnl` at desktop, resize to 375 px — no horizontal page scroll; cards match container width; tables scroll inside cards. Page re-review mobile + desktop. | `4f1624a`                               |

Execution is section by section; after each section the human reviews and commits
before the next section starts.

## Key decisions

- **Page layout (rev 2, human review).** Vertical order: header → **Distribution** row
  (histogram + CDF card spanning 2 of 3 grid columns on the left, pie card in the right third) →
  **Rankings** row (Top 10 card left, Bottom 10 card right, half width each) → drill-in panel.
  Mobile stacks everything single-column in the same order.
- **Distribution chart (histogram + CDF on one chart).** d3 numeric SVG. Bars centered on each
  bucket's `pnl_post_fee_signed_log10` x-position (signed log10 scale of the currency axis — see
  Key constants), height = `trader_count`; the x axis shows **currency positions**, not log values.
  A second (right) axis is 0–100% for a **cumulative % step line** (`trader_pct` accumulated
  ascending) in `--pm-chart-2`; the bar color is `--pm-chart-1`. Guard `pnl_post_fee_bucket_high`
  of `0` (the zero bucket) with a minimum bar width so it stays visible. These are _counts_, not
  contiguous trade data → the CDF is a step curve, not a smooth line. Tooltip per bucket:
  `bucket_range`, `trader_count`, `trader_pct`, `pnl_post_fee_sum`.
- **Pie.** Donut (`arc` inner radius); slices sized by `trader_count`, colors cycling
  `--pm-chart-1..4`, center label = total traders. Reading only (no slice interaction). Tooltip:
  band, count, `%`, `pnl_post_fee_sum`.
  Legend via the existing `ChartCard` legend (static list of `pie_bucket` labels + the color the
  chart assigns).
- **Ranking tables.** Two `TraderRankingTable` cards ("Top 10 wallets", "Bottom 10 wallets"),
  columns Rank / Wallet / PnL / PnL post-fee / Positions. Clicking a row opens the drill-in panel.
  Rows show post-fee PnL as the primary signal (`pnl_post_fee`, which the endpoint orders by);
  pre-fee `pnl` stays a secondary column.
- **Drill-in stage.** Selecting a trader closes the last selection, fetches aggregate +
  positions, and renders a detail panel **below the ranking section** (does not navigate; the two
  ranking cards stay fully visible). Aggregate stats row (PnL, post-fee PnL, position count)
  followed by a positions table sorted by `pnl_post_fee` descending (backend already returns this
  order). 404 from `fetchUserTotalPnl`/`fetchUserPositionsPnl` maps to an inline "No resolved
  positions for 0x…" empty state (existing `fetchJsonOrNull` behaviour). Close button (and Escape)
  clears the selection. White-space wrap on the truncated `token_id` and `position_key`.
- **Clients, states.** One `AbortController` per island fetch; cancelled on unmount. Loading
  "Loading trader PnL…" pulse, amber error box with the backend-run hint (same copy/classes as
  `KpiDashboard`), empty-string when `rows.length === 0`.
- **Formatting helpers** (`src/lib/format.ts`):
  - `formatWalletAddress(address)` → `0x1234…abcd` (8-char middle omitted), keeping a 10-char
    prefix/suffix pair split at a nibble boundary; exact address in the cell `title`.
  - `formatSignedUsd` → `$+1,204` / `$-412` / `$0` (sign always shown except zero).
  - `formatSignedUsdCompact` → `$+1.2K` / `$-412` (for axis ticks and header stats).
  - `formatPercent(value)` → `42.0%`.
- **Accent budget / tokens.** Charts use the existing `--pm-chart-1..4` palette (identity, not
  semantic). Trader rows: negative post-fee PnL uses **`red-600`/`green-600` only in the PnL
  post-fee cell** (semantic loss/gain per DESIGN.md §2.3); all other text stays grayscale. Cards
  `surface`/`border`/`rounded-xl`, header micro-labels uppercase tracked (`ink-muted`).
- **No new nav page in the blog collection** and no new palette tokens; nothing in `theme.css`
  changes.
- **Card sizing (rev 3, human review).** Every direct child of a `grid` row gets `min-w-0`:
  grid items default to `min-width: auto`, which lets intrinsic content (unbreakable table cells,
  the d3 SVG's pixel `width` attribute) lock the track wider than the container — ranking cards
  then overflow narrow viewports and chart cards keep a stale fixed width after resize. With
  `min-w-0` the inner `overflow-x-auto` wrappers own the overflow and the charts re-measure via
  `useChartSize`.

## Key constants

### Chart palette (existing, unchanged)

| Token   | Hex       | Role on the PnL page           |
| ------- | --------- | ------------------------------ |
| chart-1 | `#DE5E5F` | histogram bars (trader counts) |
| chart-2 | `#009B6B` | cumulative % CDF step line     |
| chart-3 | `#5E92DE` | pie slice color (cycle 3 of 4) |
| chart-4 | `#F7E1A1` | pie slice color (cycle 4 of 4) |

Grid/axis grays remain the mode-swapped `--pm-chart-grid` / `--pm-chart-axis` tokens.
`chart-4` is used for pie fills only (per DESIGN.md §2.4, avoid yellow for thin strokes on light).

### Signed log10 x-position scheme

For each bucket, plot at `x = pnl_post_fee_signed_log10` (already in the payload):
−5 → −$100k, −4 → −$10k, −3 → −$1k, −2 → −$100, −1 → −$10, 0 → $0, 1 → $10, 2 → $100,
3 → $1k, 4 → $10k, 5 → $100k. Axis ticks and the tooltip render **currency**, not log exponents.
X ticks at integer positions with the currency labels above.

### Wallet truncation

```
0x1234567890abcdef1234567890abcdef12345678
→ 0x12345678…12345678   (8 + "…" + 8; title = full address)
```

### Routes & files

| Path                                             | Type      | Purpose                                                                               |
| ------------------------------------------------ | --------- | ------------------------------------------------------------------------------------- |
| `/pnl`                                           | page      | trader PnL page                                                                       |
| `src/pages/pnl.astro`                            | page      | shell → `<PnlDashboard client:load />`                                                |
| `src/components/PnlDashboard.tsx`                | island    | fetch + layout + drill-in state                                                       |
| `src/components/TraderRankingTable.tsx`          | component | ranking table, clickable rows                                                         |
| `src/components/charts/BucketHistogramChart.tsx` | chart     | histogram bars + CDF step line                                                        |
| `src/components/charts/PieChart.tsx`             | chart     | donut of pie bands                                                                    |
| `src/lib/format.ts`                              | util      | + `formatWalletAddress`, `formatSignedUsd`, `formatSignedUsdCompact`, `formatPercent` |

No new API-client code, no new types, no `theme.css` changes.

## Verification checklist

- [ ] `bunx astro check` passes (0 errors / warnings / hints)
- [ ] `bun format` clean (`format:check` passes)
- [ ] `bun run build` succeeds (pages: `/`, `/dashboard`, `/pnl`, `/blog`, 2 posts, 2 `.md` files)
- [ ] Distribution chart: bars match `trader_count` per bucket; CDF step line reaches ~100%
- [ ] Histogram bars render only (no bars at numeric-0 counts); zero bucket still visible
- [ ] Pie slices sized by `trader_count`; total traders shown in the center; legend matches
- [ ] Top/bottom tables: 10 rows each, post-fee ordering matches the backend, negative PnL cell is red
- [ ] Clicking a ranking row opens the drill panel with aggregate stats + positions; close & Escape work
- [ ] Drill-in on a trader with no resolved positions shows the "no resolved positions" empty state
- [ ] Tooltips (histogram, pie) show band, count, %, and sum; no tooltip on empty areas
- [ ] Navigation: header "Dashboard" → `/dashboard`, "PnL" → `/pnl`, "Blog" → `/blog`
- [ ] Visual pass light/dark: charts, tables, and drill panel follow tokens; accent budget respected
- [ ] Layout rev 2: distribution row on top (histogram left ~2/3, pie right ~1/3), Top/Bottom tables side by side below, drill panel last
- [ ] Wallet addresses never wrap to a second line in ranking tables
- [ ] Mobile pass: tables scroll horizontally, drill panel and center-label fit the viewport
- [ ] No horizontal page scroll at 375 px (including after loading at desktop width and resizing down); ranking/chart cards never exceed the container width
