# Fix daily OI formula (USD collateral, drops at resolution)

## Task

Fix `fct__daily_oi` + `fct__token__daily_oi`. Audit confirmed 4 bugs:

1. Converts inflate OI: `convert_to_yes` +3.58B vs `convert_from_no` −0.25B raw shares (+3.33B phantom of the 6.38B). NegRisk converts are adapter-mediated reshuffles (1 NO burned ↔ 1 YES minted in each of k−1 other markets), not $1/share collateral. **User decision: keep converts in for now.**
2. Double-count: split/merge/mint-fill/burn-fill rows arrive as equal-magnitude YES+NO pairs → summing both sides = 2× collateral. Fix: market sets = (YES_out + NO_out) / 2.
3. No settlement drain (why OI never drops): `wc_events` has no redemption events; resolved markets never leave the sum (30 of 413 days negative). Fix: zero balances on/after `resolved_on_timestamp` (from `stg__wc_markets`; 41,573/41,649 markets resolved).
4. Unit: overall OI switches to USD collateral sets (user decision). Token-level stays raw shares.

Data caveats (documented, not fixable in dbt): near-zero source coverage before Nov 2025; full coverage only from ~Jun 2026; only 76 open markets in `wc_markets`, so the final OI value will be small — the deliverable is a curve that drops at resolution waves.

## Changes

### dbt-transform

- NEW `models/intermediate/market_level/int__markets__daily_oi.sql` (table)
  - 6 OI trade types → per-token daily delta → per-token cumulative
    (converts kept per user decision)
  - join `stg__wc_markets` (deduped per token_id: `min(condition_id)`, `min(cast(resolved_on_timestamp as date))`)
  - market sets = `sum(token_shares) / 2` per (condition_id, day)
  - dense calendar per market: first OI event day → `coalesce(res_date, max(event date))`, `last_value(... ignore nulls)` carries balance over quiet days
  - zero on/after `res_date`
- REWRITE `models/marts/overall/fct__daily_oi.sql` (table): `sum(oi) group by metric_date` over the int model. Dense daily series, USD, drops at resolution. Column name `oi` unchanged (backend untouched).
- UPDATE `models/marts/token/fct__token__daily_oi.sql` (table): keep 6 types + sparse cumulative; add resolution zeroing (`case when metric_date >= res_date then 0`) plus an explicit zero row at `res_date` (deduped via group-by min) so consumers see the drop.
- schema.yml: add `int__markets__daily_oi` to `intermediate/schema.yml` (unique condition_id+metric_date, not_nulls); rewrite descriptions of both fct models (USD semantics, zeroing, converts caveat).

### backend

- None. Controllers only filter/cast; `oi` column unchanged.

### frontend

- `charts/TimeSeriesChart.tsx`: add optional `valueFormatter` prop (default `formatCompactNumber`) used by `tooltipHtml` (currently hardcoded).
- `KpiDashboard.tsx`: OI chart description → "Cumulative platform-wide open interest (USD collateral)"; pass `formatUsdCompact` as y-tick + tooltip formatter.
- `TokenDetail.tsx`: OI chart stays shares; label unchanged (maybe "(end of day)" kept); passes default formatters.
- `types/api/openInterest.ts`: comment updates — `DailyOi.oi` in USD; `TokenOi.oi` in shares.

## Verification

1. `uv run dbt parse` → `uv run dbt run -s int__markets__daily_oi fct__daily_oi fct__token__daily_oi` → `uv run dbt test -s int__markets__daily_oi fct__daily_oi fct__token__daily_oi`
2. Sanity queries: final OI vs 6.38B before; count of down-days (should be ≫ 30, driven by resolution waves); biggest single-day drops coincide with mass resolution dates.
3. Frontend: `bun format` + typecheck (package.json script); OI chart shows USD ticks and resolution drops.

## Human review criterion

Dashboard OI chart: USD-denominated curve with visible drops on resolution days (e.g. mid-July 2026), ending near the outstanding of the 76 open markets — no more monotonic 6B line.
