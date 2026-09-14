# 006 - open interest (OI)

## Overall task

Add Open Interest end-to-end, from raw events to UI:

1. **dbt marts** — per-token daily OI and platform-total daily OI.
2. **Backend endpoints** — one overall, one token-scoped.
3. **Frontend** — API layer wiring plus a chart on the KPI dashboard
   (`/kpi`) and the token page (`/token/[token_id]`).

**Definition (ground truth: `analytics/archive/oi.py:42-63`):** OI is the
cumulative sum of signed `shares_delta` over events whose `trade_type` is
one of: `merge`, `split`, `clob__buy__split`, `clob__sell__merge`,
`convert_from_no`, `convert_to_yes`. Units are **shares** (per human
decision), **daily** grain (per human decision). `shares_delta` is already
signed in `stg__wc_events`, so OI = `sum(oi_delta) over (order by
metric_date)` (partitioned by `token_id` for the per-token mart) — the same
window pattern as `total_users` in `fct__daily_activity_metrics`.

Note: per the reference, OI does not decay on redemption/resolution; only
the six delta types move it. Replicate as-is.

Layering: dbt owns aggregation (tables); backend controllers only
filter/cast; frontend formats.

## Adjacent tasks (explicitly out of scope)

- USD-denominated OI (needs share-price join; diverges from reference).
- CLOB-only OI variant for the KPI scope columns (none, per human decision:
  "single chart, there is no clob only variant").
- Hourly OI granularity.
- Per-condition OI (reference summed both tokens of a condition; we ship
  per-token).
- Gap-filling sparse buckets (a cumulative balance renders correctly over
  gaps: flat carry-forward).
- Transfers moving OI (reference excludes them).

## Target DAG

```
stg__wc_events [existing]
  ├─ fct__token__daily_oi  [TABLE]  grain (token_id, metric_date):
  │                                oi = cumulative signed shares_delta
  │                                over the six OI trade types
  └─ fct__daily_oi         [TABLE]  grain (metric_date): platform-wide
                                   total oi (no partition)
```

## Key constants / config values

- OI trade types (filter list, used in both marts): `merge`, `split`,
  `clob__buy__split`, `clob__sell__merge`, `convert_from_no`,
  `convert_to_yes`.
- Endpoints: `GET /overall_daily_oi`; `GET /token_id/{token_id:str}/oi`
  (optional `start`, `end`, `limit=500`; SQL `ORDER BY metric_date DESC` +
  LIMIT, controller reverses ascending — mirrors `hourly_kpis`).
- Backend schemas: `DailyOi { metric_date: date, oi: float }`,
  `TokenOi { metric_date: date, oi: float }`; controllers cast
  `oi AS DOUBLE`.
- Frontend chart: series color `var(--pm-chart-5)` (#6250d6 — unused by the
  dashboard today), `kind: "area"`, default y-tick `formatCompactNumber`,
  time accessor `` new Date(`${row.metric_date}T00:00:00Z`) ``.
- KPI section: heading "Open interest", single chart below the All/CLOB
  scope grid, all-markets only.
- Token page: "Open interest" `ChartCard` below the price chart, own
  hydration slice with loading/error/empty states.

## TODO list

Each task ends in a human-verifiable state; commit hash recorded after each
human commit. Do not proceed without explicit permission.

### 1. dbt OI marts
- Create `marts/token/fct__token__daily_oi.sql` and
  `marts/overall/fct__daily_oi.sql` (tables) with the filter + daily sum +
  window cumulative pattern; add `schema.yml` docs, `not_null` tests, and
  singular uniqueness tests (`tests/unique_fct__token__daily_oi.sql` on
  `(token_id, metric_date)`; `unique` on `metric_date` for the total mart).
- **Human reviewer criterion:** `uv run dbt parse`, `uv run dbt run`,
  `uv run dbt test` pass; spot-check one busy token — mart's final `oi`
  equals a manual query of the six-type signed `shares_delta` sum.
- **Commit:** `833441b`

### 2. Backend endpoints
- Add `DailyOi`/`TokenOi` to `schemas.py`; add the two queries + handlers
  to `overall_controller.py` and `token_controller.py`; register both in
  `main.py`. Run backend checklist (`uv run ruff format .`,
  `uv run ruff check .`, `uv run ty check`).
- **Human reviewer criterion:** `curl
  'http://localhost:8000/overall_daily_oi'` and
  `curl 'http://localhost:8000/token_id/<known_id>/oi?limit=24'` return
  ascending rows; checklist green.
- **Commit:** `e90264f`

### 3. Frontend API + KPI OI section
- Add `DailyOi`/`TokenOi` types + parsers + `fetchOverallDailyOi` /
  `fetchTokenOi` in `lib/api/` (mirror the DailyKpi/TokenHourlyMetric
  pattern; `/api/` prefix). Add the "Open interest" section to
  `KpiDashboard.tsx` with its own fetch slice and loading/error/empty
  states. Run `bun format`; type check.
- **Human reviewer criterion:** `/kpi` renders the OI area chart below the
  two scope columns; backend-down shows the amber error, not a blank page.
- **Commit:** `ade5d22`

### 4. Token page OI card
- Add the oi fetch slice + "Open interest" `ChartCard` to
  `TokenDetail.tsx` below the price chart.
- **Human reviewer criterion:** `/token/[token_id]` shows the OI card for a
  busy token; a token with no OI events renders the empty state.
- **Commit:** `d0fab8f`

### 5. Full verification
- dbt: `uv run dbt debug`, `parse`, `run`, `test`. Backend checklist.
  Frontend: `bun format`, type check/build.
- **Human reviewer criterion:** all green; spot-check `/kpi` and
  `/token/[token_id]` for busy + sparse tokens.
- **Commit:** — (verification only; all checks green on 2026-09-14. Note:
  `bun run build` prerenders `/pnl` and needs a live backend — port 8000
  squatted by an unrelated Docker container, use
  `BACKEND_URL=http://localhost:8001`.)
