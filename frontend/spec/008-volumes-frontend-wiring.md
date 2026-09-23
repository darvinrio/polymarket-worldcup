# 008 - volumes-frontend-wiring

## Overall task

Wire the backend endpoint `GET /overall_daily_volumes`
(`backend/controllers/volume_controller.py`) to a new `/volumes` frontend page
showing 4 USD volume charts, following the existing `/kpi` page pattern
(type mirror → validated API module → React island → Astro page → nav links).

## Adjacent tasks (out of scope)

- Mobile nav dead link `/dashboard` → **fixed in step 1** (was 404; desktop uses `/kpi`)
- Notional-share (`*_notional`) charts — candidate future page addition
- `/api` proxy is dev-only; production needs a reverse proxy or backend CORS

## TODO list

### Step 1 — Type + API + plain page

- Create `frontend/src/types/api/dailyVolume.ts`: hand-written mirror of
  `DailyVolume` (msgspec, `backend/schemas.py:26`), JSDoc per field,
  `metric_date: string`
- Create `frontend/src/lib/api/volumes.ts`:
  `fetchOverallDailyVolumes(signal?)` via
  `fetchJson("/api/overall_daily_volumes")`, per-field runtime validation
  (ISO date pattern + 20 numeric fields), sorted ascending by `metric_date` —
  mirror `lib/api/overall.ts` conventions
- Create `frontend/src/components/VolumeDashboard.tsx`: island,
  fetch-on-mount with AbortController, error/loading/empty states (copy
  `KpiDashboard.tsx` shape)
- Create `frontend/src/pages/volumes.astro`: `BaseLayout` +
  `<VolumeDashboard client:load />`, title "Volumes"
- Add nav link "Volumes" → `/volumes` in `BaseLayout.astro` desktop (after
  PnL) and mobile menu; change mobile `/dashboard` → `/kpi`
- Charts 1–2 only (All-transaction volume, CLOB trade volume — plain bars)
- **Commit:** `-`
- **Reviewer criterion:** `localhost:4321/volumes` renders 2 bar charts with
  real data (backend running via
  `uv run litestar --app main:app run --reload` from `backend/`); amber error
  card renders if backend is stopped; nav links work on desktop + mobile

### Step 2 — Stacked charts + tooltip totals

- Extend `TimeSeriesChart.tsx` generically: optional chart prop adding a bold
  **Total** row to the tooltip (total accessor supplied per chart); optional
  tooltip/y-tick value formatter prop (USD pages pass `formatUsdCompact`)
- Add chart configs:
  **CLOB full-order (taker) volume** — stacked
  `clob_full_order_buy_volume_usd` + `clob_full_order_sell_volume_usd`,
  total = `clob_full_order_volume_usd`;
  **CLOB extended volume** — stacked `clob_full_order_volume_usd` +
  `clob_split_buy_volume_usd` + `clob_merge_sell_volume_usd`,
  total = `clob_extended_volume_usd`
- **Commit:** `-`
- **Reviewer criterion:** 4 cards on `/volumes`; hovering stacked bars shows
  per-component rows plus bold Total row, values `$`-formatted (e.g.
  `$30.23M`); y-ticks `$`-formatted

### Step 3 — Polish

- Card titles/descriptions, header with `N days · <date range>` (like
  KpiDashboard), all 4 charts use `formatUsdCompact` ticks
- Run `bun format` and `bunx astro check` clean
- **Commit:** `-`
- **Reviewer criterion:** visual pass on desktop + mobile; typecheck passes

## Key constants

- Endpoint: browser `fetch("/api/overall_daily_volumes")` → Vite proxy →
  `http://localhost:8000/overall_daily_volumes` (prefix stripped; backend has
  no CORS)
- Route `/volumes`, nav label "Volumes", page title "Volumes"
- Colors: existing palette `var(--pm-chart-1)` (primary bars),
  `var(--pm-chart-2)`/`var(--pm-chart-3)` for stacked components
- Field names exactly as in `backend/schemas.py:26-49` (20 floats +
  `metric_date`)
