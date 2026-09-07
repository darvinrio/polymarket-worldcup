# Spec 001 — Improve the user page (markets staging + wallet controller + frontend)

**Status:** Draft — awaiting human review
**Commits:** Human only. Commit reference column is filled in by the human after each review.
**Created:** 2026-09-02

---

## Overall task

Improve the single-trader page end to end. The data flow is currently
`raw wc_markets → stg_wc_markets (2 cols) → int_positions_pnl (settlement_value only) →
/user_pnl + /user_positions_pnl → frontend /wallet/{wallet}`. The goal:

1. **dbt:** `stg_wc_markets` becomes a *table* (already switched from ephemeral in commit
   `9c1bb98`) carrying **all 14 raw columns**, so market context flows into analytics.
2. **Backend:** the positions query joins the markets table and surfaces
   `question, condition_id, token_outcome, final_outcome` alongside
   `settlement_value`.
3. **Backend:** a new `wallet_controller` powers the wallet page with a single
   combined `GET /wallet/{wallet}` returning the aggregate row plus per-position
   rows (positions as compact arrays of tuples, no key bloat). The old
   `/user_pnl` and `/user_positions_pnl` endpoints are **deprecated and removed**.
4. **Frontend:** the page stays at `/wallet/{wallet}`; the island switches to a
   single combined fetch and renders the enriched market context in the positions
   table. Old per-endpoint API-client helpers and types are removed.
5. **Final cleanup:** the remaining `user*` naming (rankings/buckets/pie module,
   endpoints, schemas, frontend client files) is renamed to `wallet*` so the
   whole feature speaks one language.

Context:

- Backend endpoints today: `/user_pnl_ranking`, `/user_pnl_buckets`, `/user_pnl_pie`
  (aggregate distribution marts, `PnlDashboard`), and `/user_pnl` +
  `/user_positions_pnl` (single-trader wallet page). Only the last two are
  superseded by the new combined endpoint; the distribution endpoints stay until
  the final rename task.
- `stg_wc_markets.sql` currently selects `token_id, settlement_value` only;
  raw `wc_markets.parquet` has 14 columns (verified; 83,298 rows).
- The warehouse is **stale** — `warehouse.duckdb` still has no `stg_*` tables
  (and a leftover `raw_test`), so step 1 must rebuild it (`uv run dbt parse` +
  `uv run dbt build`). The backend reads `data/dbt_export/warehouse.duckdb`
  read-only via `backend/config.py` `DB_PATH`.

## Adjacent tasks (out of scope for this spec)

- Non-resolved / currently open positions (the page only covers resolved PnL).
- Order history, transaction-explorer links, per-market breakdown charts.
- Pagination / CSV export / trader search box.
- Trader lookups (0x prefix validation, ENS).
- Nav entry for the wallet page / landing hero mention.
- `stg_wc_events` enrichments (question context on events, etc.).
- Vercel production backend URL (`vercel.json` rewrite target stays as-is).
- Deleting the discarded `raw_test` table (housekeeping, not needed for these
  tasks).

## TODO

| #  | Task                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Commit |
| -- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| 1  | **dbt: full markets staging table.** Rewrite `dbt-transform/models/staging/stg_wc_markets.sql` to select all 14 raw columns explicitly (positional projection, no renames): `token_id, question, event_market_name, event_market_id, condition_id, tags, neg_risk, market_start_time, market_end_time, resolved_on_timestamp, orders_end_time, final_outcome, token_outcome, settlement_value`. Update `dbt-transform/models/staging/schema.yml`: description drops the "Ephemeral" wording and documents the full column list; add `data_tests: unique` on `token_id`; add `data_tests: not_null` on the 7 columns verified 0-null in the raw file — `token_id, question, condition_id, tags, neg_risk, final_outcome, token_outcome`. Timestamp / value columns with real nulls (`market_start_time` 126, `market_end_time` 606, `resolved_on_timestamp` 152, `orders_end_time` 736, `settlement_value` 152, `event_market_id` 72498 nulls) are documented but **left untested**. Rebuild: `uv run dbt parse`, `uv run dbt build`, `uv run dbt test`. (Note: `uv run dbt config` does not exist; use `uv run dbt parse` per PAPERCUTS.) **Reviewer criterion:** `stg_wc_markets` appears as a table in `data/dbt_export/warehouse.duckdb` with all 14 columns; `uv run dbt test` passes including the new unique/not_null tests; `int_positions_pnl` / `int_user_pnl` / `fct_*` still build and their row counts are unchanged. | `7eee401` |
| 2  | **Backend: `wallet_controller` + combined `GET /wallet/{wallet}`.** New `backend/controllers/wallet_controller.py`. Constants: `WALLET_USER_QUERY = SELECT trader, CAST(pnl AS DOUBLE), CAST(pnl_post_fee AS DOUBLE), position_count FROM int_user_pnl WHERE trader = ?` and `WALLET_POSITIONS_PNL_QUERY = SELECT p.position_key, p.token_id, CAST(p.settlement_value AS DOUBLE), CAST(p.final_shares AS DOUBLE), CAST(p.usd_fee AS DOUBLE), CAST(p.usd_on_resolution AS DOUBLE), CAST(p.usd_invested AS DOUBLE), CAST(p.usd_realized AS DOUBLE), CAST(p.pnl AS DOUBLE), CAST(p.pnl_post_fee AS DOUBLE), m.question, m.condition_id, m.token_outcome, m.final_outcome FROM int_positions_pnl p LEFT JOIN stg_wc_markets m USING (token_id) WHERE p.trader = ? ORDER BY p.pnl_post_fee DESC`. New schemas in `backend/schemas.py`: `WalletDetail(Struct)` with `user: UserPnlRow` and `positions: list[tuple[str, str, float, float, float, float, float, float, float, float, str, str, str, str]]` (14-tuple; **no per-key objects**). Handler `get_wallet_detail(db, wallet) -> WalletDetail`: lowercase the wallet arg, fetch the aggregate row (404 `NotFoundException` if absent), fetch positions, return the combined payload. Register the handler in `backend/main.py`. **Remove** `get_user_total_pnl` + `get_user_positions_pnl` from `user_pnl_controller.py` and the `UserPositionPnl` schema; keep `/user_pnl_ranking`, `/user_pnl_buckets`, `/user_pnl_pie` untouched. **Reviewer criterion:** `GET /wallet/<real-addr>` returns `{"user": {trader, pnl, pnl_post_fee, position_count}, "positions": [[…14 values…], …]}` with market columns populated; bogus address → 404; `GET /user_pnl` and `/user_positions_pnl` respond 404/not found; `uv run ruff format .`, `uv run ruff check .`, `uv run ty check` all pass. | `b77ecea` |
| 3  | **Frontend: consume combined wallet endpoint.** New `frontend/src/types/api/walletDetail.ts`: `WalletSummary` (trader, pnl, pnl_post_fee, position_count) and `WalletPosition` as a 14-tuple type `[string, string, number, number, number, number, number, number, number, number, string, string, string, string]` (constants: position key, token id, settlement value, final shares, usd fee, usd on resolution, usd invested, usd realized, pnl, pnl post-fee, question, condition id, token outcome, final outcome). New `frontend/src/lib/api/walletDetail.ts`: `fetchWalletDetail(wallet, signal)` calling `/api/wallet/{wallet}` via `fetchJsonOrNull` (404 → `null` for the empty state) + a `parseWalletDetail` validator. Rewrite `frontend/src/components/WalletDetail.tsx` to a single fetch; stats row reads `payload.user`; positions table renders the 14-tuple with columns Question · Outcome · PnL post-fee (order per tuple; final outcome surfaced as color/check against settlement). Delete `fetchUserTotalPnl` + `fetchUserPositionsPnl` from `frontend/src/lib/api/userPnl.ts` (and their now-unused parsers); ranking/buckets/pie unchanged. Page shell `src/pages/wallet/[wallet].astro` and `TraderRankingTable` links unchanged (still `/wallet/{address}`). **Reviewer criterion:** in `bun dev` `/wallet/<real-addr>` shows aggregate stats + enriched table from one fetch; bogus address → "No resolved positions" empty state (404 → null); `bunx astro check` clean; `bun format` clean. | `b90926e`, `925a858` |
| 4  | **Final `user` → `wallet` rename (whole module).** Backend: rename file `user_pnl_controller.py` → `wallet_pnl_controller.py` (module import + functions follow), routes `/user_pnl_ranking|buckets|pie` → `/wallet_pnl_*`, schemas `UserPnlRow/UserPnlRanking/UserPnlBucket/UserPnlPie` → `WalletPnl*`; update `main.py` registration + `PnlDashboard`/`TraderRankingTable` imports. Frontend: `userPnl.ts` → `walletPnl.ts`, `UserPnl*` → `WalletPnl*`, client `/api` paths updated. **Reviewer criterion:** grep for `user_pnl`/`UserPnl` across repo returns nothing (except docs/specs); every page `/`, `/kpi`, `/pnl`, `/wallet/{wallet}` renders; full backend checklist (`ruff format/check`, `ty check`) + frontend (`bunx astro check`, `bun format`) green. |

Execution is section by section; after each section the human reviews and commits
before the next section starts.

## Key decisions

- **One controller owns the wallet page.** `wallet_controller.py` returns the full
  page payload from `GET /wallet/{wallet}` — one round trip. The distribution
  endpoints (`/user_pnl_ranking|buckets|pie`) stay in `user_pnl_controller.py`
  until the final rename task folds everything into `wallet_pnl_controller.py`.
- **`/wallet/{wallet}` replaces `/user_pnl` + `/user_positions_pnl`.** The old
  endpoints and `UserPositionPnl` schema are deleted, not deprecated. The
  combined endpoint returns **both** the aggregate row and positions; the
  frontend makes exactly one request.
- **Positions are arrays of tuples, not objects.** `positions: [[…14…], …]`.
  The tag order is fixed and documented (constants below); compact, no key
  bloat. The 404 → `null` empty-state mapping (`fetchJsonOrNull`) is kept.
- **`LEFT JOIN` on markets, `USING (token_id)`.** The `stg_wc_markets` table is
  the join target; positions with no market row are surfaced with `NULL` market
  text fields rather than dropped (analytics guarantee cleanliness; presentation
  decides).
- **`settlement_value` stays from `int_positions_pnl`.** It is already aggregated
  there; the join only adds the four market text columns (`question`,
  `condition_id`, `token_outcome`, `final_outcome`).
- **`stg_wc_markets` non-null tests are data-honest.** Verified from the raw
  parquet: `token_id` unique and 0-null; exactly 7 columns are guaranteed
  non-null. Timestamps / `settlement_value` / `event_market_id` have real nulls
  so they skip `not_null`. No coalescing, no behavior change.
- **Frontend page route unchanged** (`/wallet/{wallet}`, on-demand, `prerender =
  false`); `WalletDetail.tsx` island is rewritten for the single-fetch
  payload;`TraderRankingTable` + `/wallet` links and the stats row keep their
  rendering, only data source changes.
- **Final rename is one atomic step.** Routes, schemas, client files, and all
  imports move in one task so the feature reads `wallet` everywhere at the end
  and there is never a half-renamed state left behind.

## Key constants

### Markets staging — 14 columns / test coverage

| Column                    | Type | Raw nulls         | Staging test          |
| ------------------------- | ---- | ---------------- | --------------------- |
| `token_id`                | VARCHAR | 0 (unique) | unique + not_null   |
| `question`                | VARCHAR | 0               | not_null             |
| `event_market_name`        | VARCHAR | 0               | —                    |
| `event_market_id`          | VARCHAR | 72498          | —                    |
| `condition_id`             | VARCHAR | 0               | not_null             |
| `tags`                     | VARCHAR | 0               | not_null             |
| `neg_risk`                 | BOOLEAN |0                | not_null             |
| `market_start_time`        | VARCHAR |126              | — (real nulls)      |
| `market_end_time`          | VARCHAR |606              | — (real nulls)      |
| `resolved_on_timestamp`    | VARCHAR |152              | — (real nulls)      |
| `orders_end_time`          | VARCHAR |736              | — (real nulls)      |
| `final_outcome`            | VARCHAR |0                | not_null             |
| `token_outcome`            | VARCHAR |0                | not_null             |
| `settlement_value`         | DECIMAL(38,6) |152 | —                    |

Timestamps are VARCHAR with trailing `" UTC"` (e.g. `"2025-06-09 12:21:20.000 UTC"`);
`final_outcome`/`token_outcome` are lowercase text (`"no"`/`"yes"`);
`settlement_value` DECIMAL → `CAST(… AS DOUBLE)`. Stage them verbatim; no casts,
no renames, projection positional.

### Position tuple — fixed tag order (14 values)

| #  | Field | Type |
| -- | ----- | ---- |
| 0  | `position_key` | string |
| 1  | `token_id` | string |
| 2  | `settlement_value` | number (float) |
| 3  | `final_shares` | number |
| 4  | `usd_fee` | number |
| 5  | `usd_on_resolution` | number |
| 6  | `usd_invested` | number |
| 7  | `usd_realized` | number |
| 8  | `pnl` | number |
| 9  | `pnl_post_fee` | number |
| 10 | `question` | string \| null (LEFT JOIN miss) |
| 11 | `condition_id` | string \| null |
| 12 | `token_outcome` | string \| null |
| 13 | `final_outcome` | string \| null |

### Endpoints

| Backend | Frontend client | Purpose |
| ------- | --------------- | ------- |
| `GET /wallet/{wallet}` | `fetchWalletDetail` → `/api/wallet/{wallet}` | combined page payload (user + tuple positions); 404 → `null` |
| `GET /user_pnl_{ranking,buckets,pie}` (renamed task 4 → `/wallet_pnl_*`) | `fetchUserPnl…` → `/api/user_pnl_…` (renamed → `/api/wallet_pnl_…`) | distribution page |
| `GET /` (hello test) | —                | backend hello |

Dev proxy: `/api/*` → `http://localhost:8000` (vite, `astro.config.mjs`), prefix stripped. `vercel.json` rewrite target unchanged (production backend URL not part of this spec).

### /wallet payload shape

```json
{
  "user": {
    "trader": "0x…",
    "pnl": 12.34,
    "pnl_post_fee": 11.11,
    "position_count": 5
  },
  "positions": [
    ["…position_key", "…token_id", 1.0, 250.0, 0.12, 250.0, 90.0, 0.0, 160.0, 159.88, "Will Poland qualify…?", "0xbd90…", "Yes", "no"],
    …
  ]
}
```

Note: order in the example—`final_outcome`/`token_outcome` shown per staging column order; the **canonical tuple order is the table above** (questions string cols 10–13 ending `token_outcome`, `final_outcome`).

## Verification checklist

- [ ] `uv run dbt parse` passes; `uv run dbt build` creates `stg_wc_markets` as a table; `uv run dbt test` green (incl. `token_id` unique + 7 not_null)
- [ ] downstream `int_*`/`fct_*` build unchanged; `GET /user_pnl_ranking`/`/user_pnl_buckets`/`/user_pnl_pie` still return the same data
- [ ] `GET /wallet/<real addr>`: combined payload, positions tuples 14-wide, market columns populated, `pnl_post_fee DESC`
- [ ] `GET /wallet/<bogus addr>`: 404; frontend maps to "No resolved positions"
- [ ] `GET /user_pnl` / `/user_positions_pnl` removed (404)
- [ ] backend: `uv run ruff format .` → `uv run ruff check . --fix` → `uv run ruff check .` → `uv run ty check`
- [ ] frontend `bunx astro check`, `bun format`, `bun run build`, dev `bun dev` proxies `/api` → `localhost:8000`
- [ ] `/pnl → /wallet/{wallet}` deep link: stats + enriched positions render from one fetch; bogus → empty state; light/dark + mobile visual pass; no horizontal page scroll at 375px; table scrolls inside card
- [ ] final task grep: no `user_pnl` / `UserPnl` remains outside docs/specs; all pages render

## Issues found while planning (feed into task decisions)

- Warehouse was not rebuilt after the staging materialization change — `stg_*`
  tables absent from `warehouse.duckdb`; every backend query against staging
  would fail until step 1 runs `uv run dbt build`.
- Raw `wc_markets` has real nulls (`settlement_value` 152, `market_end_time`
  606, `event_market_id` 72498) — the non-null test set is per-column honest,
  not "all except event_* and settlement_value".