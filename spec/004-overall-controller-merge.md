# 004 - Merge daily KPI + wallet PnL into an overall controller

## Overall task

Mirror the recent dbt mart reorg (`marts/overall/`, `marts/wallet/`, `marts/prices/`)
in the backend controller layer. `daily_kpi_controller.py` and
`wallet_pnl_controller.py` both serve the "overall platform" domain; merge them
into a single `overall_controller.py` and prefix every endpoint and handler
function with `overall_`, matching the `fct__overall__*` model naming.

- Backend: one `overall_controller.py` with all four handlers; the two old
  controller files are deleted; `main.py` rewired.
- Frontend: full mirror — `lib/api/dailyKpi.ts` + `lib/api/walletPnl.ts` merge
  into one `lib/api/overall.ts` with `overall`-prefixed exports; callers and
  stale docstring pointers updated.

Payload shapes, SQL, and schemas are unchanged — this is a pure rename/merge.

## Adjacent tasks (explicitly out of scope)

- Renaming `schemas.py` types (`DailyKpi`, `WalletPnl*`) or
  `types/api/*` type names — only endpoints and function definitions rename.
- Renaming the dbt model `fct__daily_activity_metrics` (sits in
  `marts/overall/` but kept its name in the dbt refactor).
- Any change to queries, payload ordering, or controller filtering logic.
- Merging the remaining domain controllers (`wallet`, `token`) — same pattern
  would apply later if desired.

## Key constants / config values

### Endpoints (backend)

| Old | New | Handler |
|---|---|---|
| `GET /daily_kpi` | `GET /overall_daily_kpi` | `get_overall_daily_kpi` |
| `GET /wallet_pnl_ranking` | `GET /overall_wallet_pnl_ranking` | `get_overall_wallet_pnl_ranking` |
| `GET /wallet_pnl_buckets` | `GET /overall_wallet_pnl_buckets` | `get_overall_wallet_pnl_buckets` |
| `GET /wallet_pnl_pie` | `GET /overall_wallet_pnl_pie` | `get_overall_wallet_pnl_pie` |

Response schemas unchanged: `DailyKpi`, `WalletPnlRanking`, `WalletPnlBucket`,
`WalletPnlPie`. SQL constants move verbatim (`DAILY_KPI_QUERY`,
`TOP_PNL_QUERY`, `BOTTOM_PNL_QUERY`, `PNL_BUCKETS_QUERY`, `PIE_BUCKETS_QUERY`).

### Frontend

- `lib/api/overall.ts` (replaces `dailyKpi.ts` + `walletPnl.ts`):
  `fetchOverallDailyKpi`, `parseOverallDailyKpiList`,
  `parseOverallWalletPnlRanking`, `parseOverallWalletPnlBucketList`,
  `parseOverallWalletPnlPieList`. Fetch URL `/api/overall_daily_kpi`; parse
  error labels become `overall_*` paths.
- Callers: `pages/pnl.astro` (build-time `fetchBuildPayload("/overall_wallet_pnl_*")`),
  `components/KpiDashboard.tsx` (client-side island import).
- Docstring pointers in `types/api/dailyKpi.ts` / `types/api/walletPnl.ts`
  updated to `backend/controllers/overall_controller.py`.

## TODO list

Each task ends in a human-verifiable state. Commit hash recorded after each
human commit. Do not proceed past a section without explicit permission.

### 1. Backend merge

- Create `backend/controllers/overall_controller.py` combining both modules;
  handlers + routes renamed per the table above; module docstring covers the
  overall domain (daily KPI + wallet PnL).
- Delete `backend/controllers/daily_kpi_controller.py` and
  `backend/controllers/wallet_pnl_controller.py`.
- Rewire `backend/main.py` imports and `route_handlers`.
- Note: between this commit and task 2, `/kpi` and `/pnl` pages fail their
  fetches (old frontend paths). Accepted — commits land back to back.
- **Human reviewer criterion:** with the backend running, curl
  `/overall_daily_kpi`, `/overall_wallet_pnl_ranking`,
  `/overall_wallet_pnl_buckets`, `/overall_wallet_pnl_pie` all return 200 with
  the same payloads as before; the four old paths 404. Backend checklist green
  (`ruff format .`, `ruff check .`, `ty check`).
- **Commit:** 6adc1ca refactor[backend]: combine daily and wallet pnl into overall controller

### 2. Frontend mirror

- Merge `lib/api/dailyKpi.ts` + `lib/api/walletPnl.ts` into
  `lib/api/overall.ts` per the constants above; delete the two old files.
- Update `pages/pnl.astro` imports + build-time payload paths and
  `components/KpiDashboard.tsx` import + comment.
- Update stale backend-file references in `types/api/dailyKpi.ts` and
  `types/api/walletPnl.ts` docstrings.
- These files only compile as a unit — one commit.
- **Human reviewer criterion:** `bun dev` + backend: `/kpi` renders the KPI
  dashboard and `/pnl` renders buckets, pie, and rankings as before. Grep for
  `daily_kpi|wallet_pnl` in `frontend/src/` only hits
  `types/api/` type names and `overall.ts` labels. `bunx astro check` +
  `bun format` green.
- **Commit:** (pending)

### 3. Full verification

- Backend checklist; frontend `bun format` + `bunx astro check`; spot-check
  `/kpi` and `/pnl` with the backend running.
- **Human reviewer criterion:** all green; pages behave as in task 2.
- **Commit:** (only if fixes needed)
