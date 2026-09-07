# 007 — Positions PnL treemap on the wallet detail page

## Overall task

Add a treemap card to the wallet detail page (`/wallet/[wallet]`) visualizing
each position's PnL post fee.

- Tile area ∝ `abs(pnl_post_fee)` (area cannot be negative, so magnitude
  drives size).
- Tile color encodes the sign: green for gains, red for losses.
- Labeled tiles show question, outcome, and pnl.
- Top-20 cap by `abs(pnl_post_fee)`; all remaining positions aggregate into
  "Other gains" / "Other losses" tiles that show the hidden position count.
- An "All / Split" toggle: `All` lays the top 20 + Other tiles in one flat
  treemap; `Split` nests them under Gains / Losses group headers.

## Adjacent tasks (out of scope)

- The positions table (`WalletPositionsTable.tsx`) renders all rows — a
  ~9k-position wallet makes ~63k table cells. Existing behavior; a separate
  concern (pagination/virtualization) if it ever needs fixing.
- `/token/{token_id}` route does not exist yet, but the positions table
  already links to it.
- Mobile nav in `BaseLayout.astro` points to nonexistent `/dashboard`.
- Backend and dbt are untouched by this spec.

## Data & key constants

- Endpoint: `GET /api/wallet/{wallet}` via existing
  `fetchWalletDetail()` (`src/lib/api/walletDetail.ts`). No new fetches, no
  backend changes — `WalletDetail.tsx` already holds the response.
- Tuple indices (typed in `src/types/api/walletDetail.ts`, 30-tuple
  `WalletPosition`): `PNL_POST_FEE = 9`, `QUESTION = 26`,
  `TOKEN_OUTCOME = 28`. Exclude positions where `pnl_post_fee === 0`
  before ranking.
- `TOP_N = 20` (constant knob): visible tiles are the top 20 positions by
  `abs(pnl_post_fee)`; the remainder fold into "Other gains" / "Other
  losses" tiles — one per sign, omitted when empty, omitted when every
  position fits within the top 20. Other tile labels carry the hidden
  position count.
- Colors: gains `var(--pm-chart-2)` (#009b6b), losses `var(--pm-chart-1)`
  (#de5e5f) — same pairing as `WalletSummaryCard.tsx`. Other tiles use the
  same hue at reduced fill-opacity.
- Toggle states: `All` (flat hierarchy) | `Split` (root with Gains / Losses
  group children).
- Tile layout: d3 `treemap` (squarify), ~2px padding.
- Min text tile size: tunable knob, start ~width 48px AND height 32px.
  Below it a tile renders as a plain colored rectangle with no text; the
  tooltip still works.
- Tooltip: event delegation on the SVG (`mousemove` / `mouseleave`,
  resolving the hovered tile from the event target's datum — pattern of
  `TimeSeriesChart.tsx:418`); tooltip shows full question, outcome, and
  exact pnl.
- Formatting: `formatSignedUsdCompact` from `src/lib/format.ts`.
- Files:
  - new `src/components/charts/TreemapChart.tsx` (generic-accessor pattern
    of `SunburstChart.tsx`: React owns lifecycle, d3 owns SVG);
  - new `src/components/WalletTreemapCard.tsx` (toggle state + mapping
    `WalletPosition` tuples → chart nodes);
  - edit `src/components/WalletDetail.tsx` (render the card above the
    positions table).
- Scale behavior: ~9k-position wallets (e.g.
  `0x204f72f35326db932158cba6adff0b9a1da95e14`) stay responsive — the
  treemap layout math is millisecond-cheap and the top-20 cap bounds the
  DOM at ≤ ~23 tiles; footnote reads "Showing X of Y positions (N in
  Other)".

## TODO

1. ☑ **Treemap wired on wallet page (plain)** — `TreemapChart.tsx` +
   `WalletTreemapCard.tsx` with top-20/Other aggregation, zero-pnl
   exclusion, All/Split toggle; render card in `WalletDetail.tsx` above the
   positions table. Commit: `e63583f73145c38c7238fcb1b18325d90ca134a8`.
   _Reviewer:_ open `/wallet/<wallet with gains and losses>` → treemap with
   green/red tiles sized by |pnl|; toggle flips mixed vs split layout;
   Other tiles appear with hidden counts; test on
   `0x204f72f35326db932158cba6adff0b9a1da95e14` (~9k positions) — page
   stays responsive.
2. ▶ **Labels, tooltip, thresholds, polish** — in-tile labels (truncated
   question + outcome + pnl) above the min tile size, empty colored tiles
   below; hover tooltip with full details; footnote with shown/hidden
   counts; Other-tile opacity variant; `bun format` + typecheck clean.
   Commit: `897d047b4896ce5e285ea8d7ee81e1af1e3ee7dc``.
   _Reviewer:_ large tiles show all three label fields; tiny tiles
   text-free but hoverable; tooltip shows full question/outcome/exact pnl;
   no type errors.
