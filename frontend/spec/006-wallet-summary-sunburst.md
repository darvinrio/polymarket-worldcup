# Spec 006 — Wallet summary rebuild (IN/OUT sunburst + cashflow table)

**Status:** In progress
**Commits:** Human only. Each task's `Commit:` line is filled in by the human after review.
**Created:** 2026-09-07

---

## Overall task

Replace the three-group aggregate stat card on `/wallet/{wallet}` (`StatGroup` /
`buildSummaryGroups` in `src/components/WalletDetail.tsx`) with one summary card
containing two sections:

1. **Sunburst section** — a 3-ring sunburst showing where money came from (IN) and
   where it went (OUT), sized by USD.
2. **Table section** — the same figures in tabular form: `Label | USD | Count`.

Everything is frontend-only. No backend, dbt, or API-contract changes; the card
consumes the existing `WalletSummary` row already fetched by `fetchWalletDetail`.

### Verified data facts (checked against `main.int_wallet_pnl`, diffs 0.00)

- `invested = splits + market buys + limit buys` (USD) — exact.
- `realized = merges + market sells + limit sells + converts` (USD) — exact.
- `invested + fee + pnl_post_fee = realized + payout` — exact (dbt identity).
  Consequence: with the PnL side-switch rule below, the IN and OUT halves of the
  sunburst always balance to exactly 50/50 of the inner ring.
- All sunburst USD fields are ≥ 0 for every trader (payout, invested, realized,
  fee, and every leaf) — no negative arcs are possible.
- `transfer_count_usd` is 0 everywhere — transfers carry no USD flow and are
  excluded from the sunburst (kept as a table row only).

## Adjacent tasks (out of scope for this spec)

- Any backend/dbt change (including populating `transfer_count_usd`).
- Click-to-expand / interactive sunburst (static rings + hover tooltips only).
- A transfers sunburst segment (USD is 0; row exists in the table only).
- The position distribution section (histogram + PnL bands pie) and the positions
  table — both stay untouched.
- Extracting a shared `Card` component shell. _(Amended during task 2 at the
  human's request: the summary card moved to its own
  `src/components/WalletSummaryCard.tsx`, taking the tree mapper, cashflow
  table, and the transient old stat rows with it.)_
- Win/loss tinting of the positions table.

## TODO

### 1. Summary tree mapper + SunburstChart (plain)

- New mapper (co-located in `WalletDetail.tsx`, replacing `buildSummaryGroups`):
  `WalletSummary` → a 3-level IN/OUT tree consumed by both the chart and the
  table (single source of truth so the two sections can never disagree).
- Tree shape (USD from `WalletSummary`, in the trader's order below):
  - **IN** — children: Invested (usd_invested), Fee (usd_fee), PnL post-fee
    (only when pnl_post_fee > 0).
    - Invested leaves: Splits (split_count_usd), Market buys
      (buy_market_fills_usd), Limit buys (buy_limit_fills_usd).
  - **OUT** — children: Realized (usd_realized), Payout (usd_on_resolution),
    PnL post-fee (only when pnl_post_fee < 0).
    - Realized leaves: Merges (merge_count_usd), Market sells
      (sell_market_fills_usd), Limit sells (sell_limit_fills_usd), Converts
      (convert_count_usd).
  - Leaf order is fixed as listed (the user's enumeration), not size-sorted;
    zero-value segments are omitted from the chart but keep their table rows.
- New `src/components/charts/SunburstChart.tsx`, generic over the tree node type
  with accessor props (same pattern as `PieChart`): d3 `partition` + `arc` over
  the 3-level hierarchy; React owns the container/lifecycle, d3 owns the SVG +
  tooltip; cleanup on unmount; responsive via `useChartSize`.
  - Ring 1: IN | OUT, 50/50, IN clockwise from 12 o'clock.
  - Ring 2: the IN/OUT children above, arc length ∝ USD within their half.
  - Ring 3: leaves, nested under Invested and Realized only.
  - Center hole: post-fee PnL value (signed compact, `pnlPostFeeColor`) over a
    "PnL post-fee" microlabel.
  - Colors: IN half blue family (`chart-3`), OUT half yellow family (`chart-4`),
    shaded by fill-opacity per depth (parent stronger, leaves lighter); the
    optional PnL segment breaks family — green `chart-2` when on IN, red
    `chart-1` when on OUT.
  - Hover: per-segment tooltip (label, USD, count where the node has one,
    share % of its half), styled like the PieChart tooltip; fill-opacity
    highlight on hover; no click interactions.
- Render the chart in the summary card plain (correct data + behavior first;
  polish lands in task 3). Existing stat groups remain visible below it until
  task 3 removes them.
- **Human reviewer criterion:** `/wallet/{addr}` shows the sunburst inside the
  summary card with balanced IN/OUT halves, correct segment sizes vs the table
  numbers, green/red PnL segment on the correct side, center PnL value colored
  correctly for gainers/losers/zero, and tooltips on every segment; a zero-PnL
  trader shows no PnL segment; `bunx astro check` clean.
- **Commit:** f50cd8b

### 2. Cashflow table + card layout

- Section 2 of the same card: `Label | USD | Count` table driven by the same
  tree, rows in the tree's order with IN/OUT group headings:
  - IN group: Invested (USD = usd_invested, count = sum of leaf counts) with
    indented leaves Splits / Market buys / Limit buys (leaf counts; USD leaf
    values), Fee (count blank), PnL post-fee only when > 0 (green, count blank).
  - OUT group: Realized (count = sum of leaf counts) with indented leaves
    Merges / Market sells / Limit sells / Converts, Payout (count blank), PnL
    post-fee only when < 0 (red, count blank).
  - "Other" rows after the groups: Positions (count = position_count, USD
    blank), Transfers (count = transfer_count, USD = transfer_count_usd), PnL
    pre-fee (signed USD, count blank).
  - USD column right-aligned compact currency (`formatUsdCompact`; signed for
    the PnL rows via `formatSignedUsdCompact`); counts right-aligned plain
    integers; blank rendered as an em dash for scanability.
- Card layout: one grid — desktop ≥ lg: table left, sunburst right
  (3fr/2fr minmax columns); below lg: sunburst on top, table below, via `order`
  utilities (chart `order-1 lg:order-2`, table `order-2 lg:order-1`, single DOM).
- **Human reviewer criterion:** the card shows table left / sunburst right on
  desktop and sunburst above table at mobile width; every sunburst segment has
  a matching table row with identical USD (and count where applicable);
  Positions/Transfers/PnL-pre-fee rows present; no horizontal scroll at 375px.
- **Commit:** 151a17c

### 3. Theme polish + old summary removal

- Delete `Stat`, `StatGroup`, `SummaryStat`, `SummaryStatGroup`,
  `buildSummaryGroups` and their render block; the summary card is now only
  sunburst + table.
- Theme pass: dark-mode contrast of the shaded arcs, tooltip readability,
  center text sizing, focus-visible/aria labels on the chart container,
  table spacing/typography to match the positions table conventions.
- `bun format` + `bunx astro check` + `bun run build` clean.
- **Human reviewer criterion:** old grouped stat rows are gone; light/dark +
  375px visual pass on the whole wallet page; build green.
- **Commit:** f10563c

### 4. Fee color, segment-tinted labels, sunburst legend

_(Amended at the human's request after task 3: three visual fixes to the
summary sunburst.)_

- Fee color: the Fee segment breaks the IN blue family — new mode-constant
  chart token `--pm-chart-5` `#6250d6` (purple) in theme.css, mapped through
  the `@theme` block like `chart-1..4`. The Fee node uses it everywhere its
  color accessor flows: chart fill, tooltip color chip.
- Segment label color (corrected after the first take): in-arc labels render
  ink — near-black in light mode, near-white in dark mode (`--pm-ink`) —
  rather than the segment color. (The human's first ask was segment-tinted,
  then ink; the literal black-in-dark/white-in-light swap is dropped since
  white on the pale light-mode arcs is unreadable.) Callout labels stay ink
  too — they sit outside the arcs on the card surface.
- Legend beneath the sunburst: fixed entries Invested (`chart-3`), Realized
  (`chart-4`), Fee (`chart-5`), PnL post-fee (`chart-2` for gain / `chart-1`
  for loss; entry omitted when pnl_post_fee is exactly 0, mirroring the
  no-PnL-segment rule). Payout intentionally excluded (not in the request).
  Styling mirrors the ChartCard legend (small rounded swatch + text-xs
  muted); the chart column becomes a flex column with the chart in a
  flex-1/min-h-0 wrapper so the legend sits beneath the pies without
  breaking the lg stretch-to-table-height behavior or the mobile min-height.
- `bun format` + `bunx astro check` + `bun run build` clean.
- **Human reviewer criterion:** Fee arc, tooltip chip, and legend swatch all
  show `#6250d6`; in-arc labels read as ink in both modes (near-black light /
  near-white dark); legend
  sits beneath the sunburst with Invested/Realized/PnL/Fee (PnL row absent
  only for exactly-zero PnL); layout unchanged at 375px and lg; checks green.
- **Commit:**

Execution is section by section; after each section the human reviews and commits
before the next section starts.

## Key decisions

- **Post-fee PnL everywhere.** The side-switch segment and the center value both
  use `pnl_post_fee` (headline metric; makes IN and OUT halves balance exactly).
- **Side-switch rule.** Gain → PnL segment appends to IN (green); loss → appends
  to OUT (red); zero → no PnL segment anywhere. Both halves always sum equal.
- **Static sunburst.** All 3 rings always visible; hover tooltips carry detail.
  The table below/beside it covers exact numbers, so no expand/collapse states.
- **One tree feeds both sections.** A single mapper builds the IN/OUT tree;
  chart and table are two views of it — no second aggregation to drift.
- **USD-sized arcs, fixed leaf order.** Arc length ∝ USD; order inside each
  parent follows the user's enumeration (stable, matches the table row order)
  rather than size-sorting.
- **Colors via existing tokens.** IN = `chart-3` blue family, OUT = `chart-4`
  yellow family, shaded with fill-opacity (dark-mode safe, mode-constant
  palette); PnL segment uses the semantic `chart-2`/`chart-1` per DESIGN.md.
  _(Amended task 4: Fee breaks the IN family with `chart-5` `#6250d6`, and
  in-arc labels render mode-following ink rather than segment tints.)_
- **Transfers excluded from the chart**, kept as an "Other" table row (USD is 0
  warehouse-wide).
- **Layout via CSS grid + order utilities**, single DOM, no duplicated markup.
- **Chart and summary card are their own files.** `charts/SunburstChart.tsx`
  (accessor-prop generic like `PieChart`); `WalletSummaryCard.tsx` holds the
  summary card, tree mapper, cashflow table, and transient old stat rows
  (amended from the original co-located-in-`WalletDetail.tsx` plan at the
  human's request during task 2).

## Key constants

- Endpoint: `/api/wallet/{wallet}` only (existing payload; no new fetches).
- Chart palette: `--pm-chart-1` #DE5E5F (loss), `--pm-chart-2` #009B6B (gain),
  `--pm-chart-3` #5E92DE (IN), `--pm-chart-4` #F7E1A1 (OUT),
  `--pm-chart-5` #6250D6 (fee, added task 4).
- Card shell (unchanged): `flex min-w-0 flex-col gap-3 rounded-xl border
border-border bg-surface p-4 shadow-sm`.
- Card grid: `lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]`; chart column
  `order-1 lg:order-2`, table column `order-2 lg:order-1`.
- Number formats: USD via `formatUsdCompact`, signed via
  `formatSignedUsdCompact`, counts via `String(n)`, blank cells as "–".
- Tooltip: mirrors the PieChart tooltip (dark panel, 11px, tabular-nums rows).

## Verification checklist

- [ ] Sunburst renders with balanced halves and correct segment proportions
- [ ] PnL segment appears green on IN (gain) / red on OUT (loss) / absent (zero)
- [ ] Center shows colored post-fee PnL
- [ ] Tooltips on all segments (USD, count, share of half)
- [ ] Table matches chart numbers row-for-row; extra Other rows present
- [ ] Desktop: table left / chart right; mobile: chart top / table below
- [ ] Old stat groups removed; `bunx astro check`, `bun format`, `bun run build` green
- [ ] Light/dark + 375px visual pass — final sweep pending human confirmation
- [ ] Fee segment purple (`#6250d6`) in chart, tooltip chip, and legend (task 4)
- [ ] In-arc labels ink: near-black in light mode, near-white in dark (task 4)
- [ ] Legend (Invested / Realized / PnL / Fee) beneath the sunburst (task 4)
