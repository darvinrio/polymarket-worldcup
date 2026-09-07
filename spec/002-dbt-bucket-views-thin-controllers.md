# 002 - dbt bucket views + thin controllers

## Overall task

Refactor so that dbt owns all business logic and the backend is a thin
filtering/casting layer:

- Controllers only **filter** (WHERE / ORDER BY / LIMIT) and **cast**.
  No multiplications, ratios, or derivation in backend SQL or Python.
- In dbt: **aggregations are tables**, **computations are views**.
- Move pnl bucketing into a reusable macro applied in a **view** (not stored
  in the materialized `int_wallet_pnl`).
- Build chart-ready fct **views** that include `trader_pct` derived from the
  base table's row count (never stored as a ratio).
- Move the market-metadata join for the wallet page into a dbt view.
- Make the pnl page static by fetching its three payloads once at build time
  in `pnl.astro` frontmatter (fails the build if the backend is unreachable).

## Adjacent tasks (explicitly out of scope)

- Per-user individual-position bucketing reusing the macro (the stated future
  driver, but not in this task).
- Parity/adoption of `analytics/utils/bucket.py` logic beyond the macro parity
  check; the analytics scripts are left as-is.
- CI-based frontend builds with no reachable backend; build-time fetch assumes
  a local build with the backend running.
- Any backend response caching; caching is done via build-time fetch only.

## Target DAG

```
int_positions_pnl              [TABLE]  unchanged (per-position pnl)
  ├─ int_wallet_pnl            [TABLE]  slim: trader, pnl, pnl_post_fee, position_count
  │  │                                  (keeps `pnl_post_fee is not null` filter)
  │  └─ int_wallet_pnl_bucketed  [VIEW]  applies signed_bucket macro
  │        │                             → pnl_post_fee_bucket_low, pnl_post_fee_bucket_high, pie_bucket
  │        ├─ fct_wallet_pnl_buckets  [VIEW]  group by (low, high): trader_count, trader_pct, pnl_post_fee_sum
  │        └─ fct_wallet_pnl_pie      [VIEW]  group by pie_bucket: trader_count, trader_pct, pnl_post_fee_sum
  └─ int_positions_pnl_enriched  [VIEW]  int_positions_pnl LEFT JOIN stg_wc_markets
                                         (question, condition_id, token_outcome, final_outcome)
```

Views recompute bucketing on the current `int_wallet_pnl` table; nothing
bucket-derived is persisted. `trader_pct` is a derived ratio over the base
table count and stays in the views so it can never go stale.

## Key constants / config values

### Macro

`{{ signed_bucket(column, prefix) }}` — signed power-of-10 bucketing matching
`analytics/utils/bucket.py::bucket_pl`.

- Emits **only** `{prefix}_bucket_low`, `{prefix}_bucket_high`, `pie_bucket`.
- `sign` / `signed_log10` are internal to the computation only — they are not
  emitted, not stored, and not in any API payload.
- Bucket math (base 10):
  - magnitude in `(-1, 1]` band: `low = -10.0`, `high = 10.0`
  - else `low = sign · 10^floor(log10(|x|))`, `high = sign · 10^(floor+1)`
  - then `low = least(raw_low, raw_high)`, `high = greatest(raw_low, raw_high)`
  - `sign` is `sign(x)`, or `1.0` when `x = 0`
- Pie thresholds on `greatest(low, high)`:
  - `< -100` → `Significant Loss ($-100+)`
  - `< 0`    → `Small Loss ($-100 to $0)`
  - `< 100`  → `Small Gain ($0 to $100)`
  - else     → `Positive ($100+)`

### fct views

- `trader_pct = ROUND(100.0 * trader_count / (SELECT count(*) FROM int_wallet_pnl), 1)`
  Must reference the **table** `int_wallet_pnl` (DuckDB metadata fast path,
  ~0.4ms on 530k rows; referencing the bucketed view would re-bucket to count).
  Denominator and `SUM(trader_count)` are equal because each trader maps to
  exactly one bucket and the bucketed view does not filter further.
- Buckets view groups by `(pnl_post_fee_bucket_low, pnl_post_fee_bucket_high)`
  (sign and signed_log10 are gone). Uniqueness test groups on the same pair.
- Real data: **14 buckets**, **4 pie bands**.

### API payloads (controllers = filter/cast only)

- `GET /wallet_pnl_buckets` → `[{pnl_post_fee_bucket_low, pnl_post_fee_bucket_high, trader_count, trader_pct, pnl_post_fee_sum}]`, ordered by low.
- `GET /wallet_pnl_pie` → `[{pie_bucket, trader_count, trader_pct, pnl_post_fee_sum}]`, ordered by trader_count DESC.
- `GET /wallet_pnl_ranking` → unchanged shape (`WalletPnlRow`).
- `GET /wallet/{wallet}` → unchanged shape; reads `int_positions_pnl_enriched`.

Dropped from API: `pnl_post_fee_sign`, `pnl_post_fee_signed_log10`,
`bucket_range` (frontend builds the range label from low/high).

### Frontend

- `BACKEND_URL` env override, default `http://localhost:8000`; read only in
  `.astro` frontmatter (server-side, never shipped).
- Build **fails** with a clear error when the backend is unreachable — stale
  data must never silently ship.
- Histogram `BucketHistogramChart` switches to a **categorical `scaleBand`**
  x-axis: bars evenly spaced by index, x tick labels are compact range
  endpoints (skip-alternating; every-other tick skipped) via existing
  `formatCompactNumber`; full `"$-1K to $-100"` label lives in the tooltip.
  No log10 math on the client.
- `PnlDashboard` becomes prop-driven (no runtime `fetch`); the three payloads
  are fetched once per build in `pnl.astro` and passed as props.

## TODO list

Each task ends in a human-verifiable state. A commit hash is recorded after
each human commit. Do not proceed past a section without explicit permission.

### 1. Docs conventions
- Add to root, `dbt-transform`, and `backend` AGENTS.md:
  "aggregations are materialized as tables; computations/derivations are
  views; backend controllers only filter and cast."
- **Human reviewer criterion:** read the three AGENTS.md files and confirm
  the convention is stated clearly.
- **Commit:** `4ae5f72` (backend + dbt-transform only; root AGENTS.md
  conventions section uncommitted at continue time)

### 2. Macro `signed_bucket`
- Create `dbt-transform/macros/signed_bucket.sql` emitting
  `{prefix}_bucket_low`, `{prefix}_bucket_high`, `pie_bucket`.
- Parity-check output against `analytics/utils/bucket.py::bucket_pl` +
  `pl_prep_dist_n_pie` pie labels on the warehouse.
- **Human reviewer criterion:** macro expands via `uv run dbt compile`; a
  scratch query over `int_wallet_pnl` shows 14 rows with bounds matching the
  current `int_wallet_pnl` buckets and the 4 canonical pie labels.
- **Commit:** `200b022` (macro + parity check analysis; spec recorded)

### 3. Slim `int_wallet_pnl` + `int_wallet_pnl_bucketed` view
- Slim `int_wallet_pnl.sql` to `trader, pnl, pnl_post_fee, position_count`
  (keep `pnl_post_fee is not null`).
- New view `int_wallet_pnl_bucketed.sql` applying `signed_bucket`.
- Update `models/intermediate/schema.yml` (drop bucketed columns from
  `int_wallet_pnl`, document the new view).
- **Human reviewer criterion:** `uv run dbt run` and `uv run dbt test` pass;
  `int_wallet_pnl_bucketed` returns 14 distinct (low, high) rows matching the
  old bucket bounds.
- **Commit:** `84aef09` (slim table + bucketed view; scoped run/test green)

### 4. fct views (buckets + pie)
- Rewrite `fct_wallet_pnl_buckets.sql` and `fct_wallet_pnl_pie.sql` as
  `materialized='view'` with `trader_pct` via the base-table count subquery.
- Update `tests/unique_fct_wallet_pnl_buckets.sql` to group by
  `(pnl_post_fee_bucket_low, pnl_post_fee_bucket_high)`.
- Update `models/marts/schema.yml`.
- **Human reviewer criterion:** views query correctly; `sum(trader_pct)` ≈ 100
  with ROUND(,1); uniqueness test passes.
- **Commit:** `f9b76c4` (fcts to views + trader_pct; human also added
  `not_null` on `int_wallet_pnl_bucketed` low/high/pie in merger)

### 5. `int_positions_pnl_enriched` view
- New view = `int_positions_pnl` LEFT JOIN `stg_wc_markets` selecting
  `question, condition_id, token_outcome, final_outcome` (the columns the
  wallet page needs). Add to `intermediate/schema.yml`.
- **Human reviewer criterion:** view returns market metadata per position;
  `dbt test` passes.
- **Commit:** `04959a1` 

### 6. dbt verification
- `uv run dbt debug`, `uv run dbt config`, `uv run dbt run`, `uv run dbt test`
  all green.
- **Human reviewer criterion:** full dbt pipeline green with no changed
  warnings.
- **Commit:** None

### 7. Backend schemas + `wallet_pnl_controller`
- Slim `WalletPnlBucket` to `{pnl_post_fee_bucket_low, pnl_post_fee_bucket_high,
  trader_count, trader_pct, pnl_post_fee_sum}`; drop unused/renamed fields.
- `wallet_pnl_controller.py`: read the fct **views**; remove the window/ROUND
  ratio math and `_format_range` / `_millify`.
- **Human reviewer criterion:** `/wallet_pnl_buckets`, `/wallet_pnl_pie`,
  `/wallet_pnl_ranking` return correct payloads; `uv run ruff check .` and
  `uv run ty check` pass.

### 8. Backend `wallet_controller`
- Read `int_positions_pnl_enriched`; controller SQL becomes filter + cast +
  select only (join moved to dbt).
- **Human reviewer criterion:** `/wallet/{wallet}` returns the same payload;
  lint + type check pass.

### 9. Frontend types, api layer, formatting
- Update `WalletPnlBucket` type + parser; add `formatRange(low, high)` in
  `format.ts` via `formatCompactNumber`.
- Update `walletPnl.ts` parsers; **keep** parser functions for the static
  build-time payload, **remove** unused client `fetchWalletPnl*` wrappers if
  no longer referenced.
- **Human reviewer criterion:** `bun format` + type check pass; parsers accept
  the slimmed payloads.

### 10. Frontend `BucketHistogramChart` categorical scale
- Replace linear-log positioning with `scaleBand` categorical bands; x ticks
  = compact endpoints, skip-alternating; tooltip shows full low-to-high label.
- **Human reviewer criterion:** chart renders 14 evenly-spaced bars with the
  CDF step line and readable compact ticks.

### 11. `pnl.astro` build-time fetch + `PnlDashboard` props
- `pnl.astro` frontmatter fetches the three payloads via `BACKEND_URL`
  (default `http://localhost:8000`); **fails the build** with a clear error
  if unreachable; passes data as props to `<PnlDashboard {...} client:load />`.
- `PnlDashboard` becomes prop-driven (no `AbortController`/`fetch`).
- **Human reviewer criterion:** `bun run build` succeeds with the backend up,
  fails with a clear message with the backend down; pnl page renders from
  static data.
- **Commit:** `6363b72` (9 + 10 + 11 landed together — the typing change,
  categorical chart, and build-time page are inherently coupled and only
  compile as a unit)

### 12. Full verification
- Backend: `ruff format`, `ruff check`, `ty check`.
- Frontend: `bun format`, `bun run build`.
- dbt: `debug`, `parse`, `run`, `test`.
- **Human reviewer criterion:** all four checklists green; spot-check pages
  (pnl, daily kpi, wallet) render correctly.
