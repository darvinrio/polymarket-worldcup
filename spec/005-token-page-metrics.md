# 005 - token page hourly metrics, distribution, ranking

## Overall task

Give the dedicated token page (`/token/[token_id]`, island
`frontend/src/components/TokenDetail.tsx`) the same analytical depth the
overall and wallet pages already have. Five new data products, all
token-scoped:

1. **Hourly active traders** — distinct traders trading the token per hour.
2. **Hourly new traders** — traders whose **first-ever trade on this token**
   falls in that hour (token-scoped first-seen, per human decision).
3. **Hourly volume notional** — shares notional traded per hour.
4. **Hourly volume usd** — USD traded per hour.
5. **Distribution buckets** — per-trader post-fee PnL **restricted to this
   token** (per human decision), as both a histogram (signed power-of-10
   buckets) and a pie (coarse gain/loss bands), reusing the `signed_bucket`
   macro.

Plus a **top 10 / bottom 10 trader ranking** for the token (per human
clarification, "table" means the TraderRankingTable pattern), rendered as
two ranking tables like `PnlDashboard`.

Layering follows the established convention:

- **dbt** owns all business logic — new models in
  `dbt-transform/models/marts/token/`, mirroring `marts/overall/`.
  Aggregations are tables, computations/derivations are views.
- **Backend** controllers only filter (WHERE / ORDER BY / LIMIT) and cast.
- **Frontend** formats (USD conversion, compaction) and reuses existing
  chart/table components via accessors.

Hourly metrics use **all event types** from `stg__wc_events` (trades,
splits, merges, transfers — same semantics as `fct__daily_activity_metrics`).
CLOB-scoped hourly variants are an adjacent task, not in scope.

## Adjacent tasks (explicitly out of scope)

- CLOB-only hourly columns/variants (`clob_active_traders`, …) mirroring
  the all/CLOB dual scope of the daily KPI dashboard.
- Cross-linking the complementary token (the page already has
  `detail.complementary` but no UI uses it).
- Build-time fetch / static generation for the token page (stays
  client-side hydration like the current candles flow).
- Any new chart components — this task only **generalizes** existing ones
  (`TimeSeriesChart`, `TraderRankingTable`); `BucketHistogramChart` and
  `PieChart` are already generic and need no change.
- Response caching on the backend.
- New theme/colors — reuse the shared `--pm-chart-*` palette.

## Target DAG

```
stg__wc_events                      [STAGING]  existing (trader, token_id, block_time,
  │                                            shares_notional, usd, …)
  └─ fct__token__hourly_metrics     [TABLE]    grain: (token_id, hour bucket)
                                               active_traders, new_traders,
                                               volume_shares_notional, volume_usd

int__positions__summary             [TABLE]    existing (one row per trader+token_id,
  │                                            pnl, pnl_post_fee, …)
  ├─ fct__token__trader_pnl_buckets [VIEW]     signed power-of-10 buckets per token:
  │                                            low, high, trader_count, trader_pct,
  │                                            pnl_post_fee_sum
  ├─ fct__token__trader_pnl_pie     [VIEW]     coarse bands per token: pie_bucket,
  │                                            trader_count, trader_pct, pnl_post_fee_sum
  └─ fct__token__trader_ranking     [VIEW]     slim: trader, token_id, pnl, pnl_post_fee
                                               (backend does ORDER BY + LIMIT 10)
```

Views recompute from the current `int__positions__summary` table so
`trader_pct` can never go stale; the hourly mart is an aggregation and is
materialized as a table.

## Key constants / config values

### dbt models (all in `dbt-transform/models/marts/token/`)

**`fct__token__hourly_metrics`** — `materialized='table'`

- `token_id`, `bucket_start = time_bucket(interval 1 hour, block_time)`
  (same bucketing style as `fct__clob_candles_5m`).
- `active_traders = count(distinct trader)`.
- `new_traders`: per `(trader, token_id)` first-seen `min(block_time)`
  bucketed to the hour, counted (mirrors the `trader_first_seen` CTE
  pattern of `fct__daily_activity_metrics`).
- `volume_shares_notional = sum(shares_notional)`,
  `volume_usd = sum(usd)`.
- Sparse: rows exist only for hours with activity.

**`fct__token__trader_pnl_buckets`** — `materialized='view'`

- `int__positions__summary` filtered per token via `{{ signed_bucket('pnl_post_fee', 'pnl_post_fee') }}`,
  grouped by `(token_id, bucket_low, bucket_high)`.
- `trader_count`, `trader_pct = round(100.0 * trader_count / per-token total, 1)`,
  `pnl_post_fee_sum`. Per-token denominator (each trader holds exactly one
  position per token_id, so trader count = position count per token).

**`fct__token__trader_pnl_pie`** — `materialized='view'`

- Same source, grouped by `(token_id, pie_bucket)`; ≤ 4 canonical bands per
  token (Significant Loss / Small Loss / Small Gain / Positive).

**`fct__token__trader_ranking`** — `materialized='view'`

- `select trader, token_id, pnl, pnl_post_fee from int__positions__summary`.
- One row per `(trader, token_id)`; no aggregation — ranking order and
  limits live in the controller.

**Tests** (`models/marts/schema.yml` + singular tests in `dbt-transform/tests/`,
mirroring `tests/unique_fct__overall__wallet_pnl_buckets.sql`):

- `fct__token__hourly_metrics`: not_null on token_id, bucket_start,
  active_traders, volume_usd; singular uniqueness on
  `(token_id, bucket_start)`.
- `fct__token__trader_pnl_buckets`: not_null on token_id, low, high,
  trader_count, trader_pct; singular uniqueness on
  `(token_id, bucket_low, bucket_high)`.
- `fct__token__trader_pnl_pie`: not_null on token_id, pie_bucket,
  trader_count, trader_pct; singular uniqueness on
  `(token_id, pie_bucket)`.
- `fct__token__trader_ranking`: not_null on trader, token_id, pnl_post_fee;
  singular uniqueness on `(trader, token_id)`.

### Backend endpoints (`backend/controllers/token_controller.py` + `schemas.py`)

- `GET /token_id/{token_id:str}/hourly_kpis` → `list[TokenHourlyMetric]`
  (renamed from `/hourly` in commit `480cc12`)
  - `TokenHourlyMetric = Struct { bucket_start: datetime, active_traders: int,
    new_traders: int, volume_shares_notional: float, volume_usd: float }`.
  - Same params/pattern as the candles endpoint: optional `start`, `end`,
    `limit = 500`; SQL orders `bucket_start DESC` + `LIMIT`, controller
    reverses to ascending.
- `GET /token_id/{token_id:str}/trader_pnl_buckets` → `list[WalletPnlBucket]`
  (reuses the existing schema — identical shape; query adds
  `WHERE token_id = ?`, orders by bucket low).
- `GET /token_id/{token_id:str}/trader_pnl_pie` → `list[WalletPnlPie]`
  (reuse; `WHERE token_id = ?`, orders by trader_count DESC).
- `GET /token_id/{token_id:str}/trader_ranking` → `TokenTraderRanking`
  - `TokenTraderRankRow = Struct { trader: str, pnl: float, pnl_post_fee: float }`
    (token-scope `position_count` is trivially 1, so it is not shipped).
  - `TokenTraderRanking = Struct { top: list[TokenTraderRankRow], bottom: list[TokenTraderRankRow] }`
    — two queries: `ORDER BY pnl_post_fee DESC/ASC LIMIT 10`, mirroring
    `overall_controller`'s top/bottom pattern.

### Frontend

**Generalizations (zero behavior change for existing pages):**

- `TimeSeriesChart` becomes generic over the row type: `SeriesConfig<T>`
  with `accessor: (row: T) => number`; chart props gain a `time` accessor
  (`(row: T) => Date`-producing) replacing the hardcoded
  `` `${row.metric_date}T00:00:00Z` `` daily-midnight parse. Hourly rows
  carry full UTC timestamps and must parse as UTC. `dashboard.ts` switches
  its type to `SeriesConfig<DailyKpi>`; KPI dashboard rendering stays
  byte-identical.
- `TraderRankingTable` becomes generic with accessor props
  (`trader`, `pnl`, `pnl_post_fee` required; `positionCount` optional —
  column hidden when omitted), same accessor pattern as
  `BucketHistogramChart`/`PieChart`. `PnlDashboard` keeps rendering the
  Positions column.

**New types/fetchers (in `types/api/token.ts` + `lib/api/token.ts`):**

- `TokenHourlyMetric` (mirrors backend struct; `bucket_start: string`).
- Token buckets/pie **reuse** the existing `WalletPnlBucket`/`WalletPnlPie`
  types and parsers (identical shapes) with new fetchers.
- `TokenTraderRankRow` / `TokenTraderRanking`.

**Token page sections (order on page, after the price chart):**

1. **Token activity** — three `ChartCard`s: "Trader activity" (new traders
   bars + active traders line), "Volume — shares notional" (bars),
   "Volume — USD" (bars). Series colors reuse the shared palette:
   active traders `var(--pm-chart-3)`, new traders `var(--pm-chart-1)`,
   volume `var(--pm-chart-1)` (same hues as the overall dashboard).
2. **Trader distribution** — heading + `lg:grid-cols-3` grid (like
   `WalletDetail`): `BucketHistogramChart` (`noun="Traders"`, col-span-2)
   + `PieChart` (`noun="Traders"`).
3. **Top/bottom 10** — two `TraderRankingTable`s side by side (like
   `PnlDashboard`): "Top 10 traders on this market" / "Bottom 10 traders on
   this market"; rows link to `/wallet/{trader}`.

Hydration: new slices fetch in the existing `useEffect` on the shared
`AbortController` (a metadata 404 aborts everything, as candles do today);
each slice renders its own loading/error/empty states so one failure never
 blanks the page.

## TODO list

Each task ends in a human-verifiable state. A commit hash is recorded after
each human commit. Do not proceed past a section without explicit permission.

### 1. dbt hourly metrics mart
- Create `marts/token/fct__token__hourly_metrics.sql` (table) per the spec's
  grain/metric definitions; add `models/marts/schema.yml` docs + tests and
  `tests/unique_fct__token__hourly_metrics.sql`.
- **Human reviewer criterion:** `uv run dbt parse`, `uv run dbt run
  --select fct__token__hourly_metrics`, and `uv run dbt test` pass; querying
  the mart for a known busy token shows sane hourly rows (active_traders ≥
  new_traders per hour, volumes > 0).
- **Commit:** `8a4572d`

### 2. dbt distribution + ranking marts
- Create `fct__token__trader_pnl_buckets.sql`, `fct__token__trader_pnl_pie.sql`
  (views, `signed_bucket` macro) and `fct__token__trader_ranking.sql`
  (view); schema.yml docs + tests and singular uniqueness tests.
- **Human reviewer criterion:** `uv run dbt run` + `uv run dbt test` green;
  for one busy token `sum(trader_pct)` ≈ 100 in both bucket and pie views;
  ranking view returns one row per trader for the token.
- **Commit:** `dd273d1`

### 3. Backend hourly endpoint
- Add `TokenHourlyMetric` to `schemas.py`; add `GET
  /token_id/{token_id}/hourly` to `token_controller.py` (filter/cast only,
  start/end/limit + reverse like candles). Run the backend checklist
  (`ruff format`, `ruff check`, `ty check`).
- **Human reviewer criterion:** `curl
  'http://localhost:8000/token_id/<known_id>/hourly?limit=24'` returns ≤ 24
  rows ascending by bucket_start; checklist green.
- **Commit:** `4f6c464`

### 4. Backend distribution + ranking endpoints
- Add `TokenTraderRankRow`/`TokenTraderRanking` to `schemas.py`; add
  `trader_pnl_buckets`, `trader_pnl_pie`, `trader_ranking` endpoints
  (reuse `WalletPnlBucket`/`WalletPnlPie`). Run the backend checklist.
- **Human reviewer criterion:** the three `curl`s return token-scoped
  payloads (buckets ordered by low; pie by count DESC; ranking
  `top[0].pnl_post_fee ≥ bottom[0].pnl_post_fee`); checklist green.
- **Commit:** `2467e4c` + `7f073a0`

### 5. Frontend chart/table generalization + API layer
- Generalize `TimeSeriesChart` to a generic row type + `time` accessor;
  update `dashboard.ts` to `SeriesConfig<DailyKpi>`; generalize
  `TraderRankingTable` with accessors (optional positions column) and
  update `PnlDashboard` call sites. Add `TokenHourlyMetric`,
  `TokenTraderRankRow`, `TokenTraderRanking` types + parsers/fetchers in
  `lib/api/token.ts` (buckets/pie fetchers reuse existing types/parsers).
  Run `bun format`; type check.
- **Human reviewer criterion:** `/` KPI dashboard and `/wallet/[wallet]`
  render unchanged; `/token/[token_id]` still renders candles; type check
  and format pass.
- **Commit:** `ba7f0c0` + `787581f`

### 6. Token page: hourly activity charts
- Add the "Token activity" section (3 `ChartCard`s with series configs) to
  `TokenDetail.tsx`, hydrated independently with loading/error/empty
  states.
- **Human reviewer criterion:** `/token/[token_id]` shows the three hourly
  charts (activity + both volumes) below the price chart; a token with no
  hourly data renders the empty state, not a broken page.
- **Commit:** `9c48ebc`

### 7. Token page: distribution section
- Add the "Trader distribution" section (histogram + pie via generic
  accessors) with its own hydration slice.
- **Human reviewer criterion:** `/token/[token_id]` shows histogram + pie;
  bars/legend match bucket counts for a spot-checked token.
- **Commit:** `cfab881`

### 8. Token page: top/bottom 10 tables
- Add the ranking section: two `TraderRankingTable`s (no Positions column),
  fetched as one slice; rows link to wallet pages.
- **Human reviewer criterion:** `/token/[token_id]` shows both tables with
  working wallet links; ordering matches the backend payload.
- **Commit:** `dcc7554`

### 9. Full verification
- Backend: `uv run ruff format .`, `uv run ruff check .`, `uv run ty check`.
- Frontend: `bun format`, build/type check (`bun run build` or project
  equivalent).
- dbt: `uv run dbt debug`, `uv run dbt parse`, `uv run dbt run`,
  `uv run dbt test`.
- **Human reviewer criterion:** all checklists green; spot-check
  `/token/[token_id]` for a busy token and a sparse token (sparse should
  show empty states, not errors).
- **Commit:** —
