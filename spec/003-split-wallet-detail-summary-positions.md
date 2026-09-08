# 003 - Split wallet detail: fast summary, hydrated positions

## Overall task

`GET /wallet/{wallet}` runs the heavy per-positions query (`int_positions_pnl_enriched`, 30-value tuples) before anything on the wallet page can render. Split it into two endpoints so the single-row summary query returns immediately and the lower page sections hydrate independently:

- `GET /wallet/{wallet}` → **summary only** (`WalletPnlRow`); keeps 404-on-missing, which drives the page's "missing" state.
- `GET /wallet/{wallet}/positions` → **positions only** (`list` of the existing 30-value tuples); empty list when none, consistent with `/position_buckets` and `/position_pie`.
- Frontend `WalletDetail.tsx` splits its single all-or-nothing state machine into two slices: summary renders as soon as it lands; positions + buckets + pie hydrate as one lower "positions" slice.

Tuple shape, tag order, and width (30) are unchanged (spec 001). No dbt changes.

## Adjacent tasks (explicitly out of scope)

- Finer hydration granularity (treemap/table/charts each fetching separately) — one positions slice for now.
- Retry UX, caching, or skeleton redesign — reuse existing pulse placeholders per section.
- Any change to `/position_buckets` / `/position_pie` payloads or parsers.
- dbt model changes; controllers stay filter/cast only.

## Key constants / config values

### Endpoints (backend)

- `GET /wallet/{wallet}` → `WalletPnlRow` (bare object). 404 when the trader has no row in `int_wallet_pnl`. Runs only `WALLET_USER_QUERY`.
- `GET /wallet/{wallet}/positions` → `list[tuple[...30]]` (same 30-col shape, `pnl_post_fee DESC`). Runs only `WALLET_POSITIONS_PNL_QUERY`. Empty list for unknown traders.
- `GET /wallet/{wallet}/position_buckets`, `GET /wallet/{wallet}/position_pie` — unchanged.

### Schemas

- `schemas.py`: drop `WalletDetail`; add a `WalletPositionRow` type alias for the 30-value tuple (currently inline in `WalletDetail`). `WalletPnlRow` untouched.

### Frontend fetch paths

- `GET /api/wallet/{wallet}` → `WalletSummary | null` (null on 404).
- `GET /api/wallet/{wallet}/positions` → `WalletPosition[]`.
- Both live in `lib/api/walletDetail.ts` (mirrors the single backend controller); `parseWalletSummary` / `parseWalletPosition` are reused as-is.

### Frontend state machine

- `summary`: loading / loaded(`WalletSummary`) / missing / error — drives address card (always), cashflow summary card, and page-level missing/error.
- `positions`: loading / loaded(positions + buckets + pie) / error — drives distribution section, treemap, positions table.
- One effect, one `AbortController`, two independent promise chains. Summary 404 → abort the rest, render "missing". Positions failure → error box in the positions section only; summary stays visible.

## TODO list

Each task ends in a human-verifiable state. Commit hash recorded after each
human commit. Do not proceed past a section without explicit permission.

### 1. Backend split
- `schemas.py`, `wallet_controller.py`, `main.py` per the constants above.
- Note: between this commit and task 2, the wallet page will show its error
  box (old frontend parses the new bare-summary payload and fails). Accepted
  — commits land back to back.
- **Human reviewer criterion:** curl `GET /wallet/{addr}` returns the bare
  summary row, `GET /wallet/{addr}/positions` returns the tuples, unknown
  trader 404s on summary and `[]` on positions. Backend checklist green
  (`ruff format/check`, `ty check`).
- **Commit:** 5036e06d2c0d4e3d262f0def4a3ae45b649f20b4

### 2. Frontend types + api + island
- `types/api/walletDetail.ts`: drop `WalletDetailPayload`; keep `WalletSummary`,
  `WalletPosition`, tag constants.
- `lib/api/walletDetail.ts`: `fetchWalletSummary` + `fetchWalletPositions` as
  above.
- `WalletDetail.tsx`: two-slice state machine per the constants above.
- These three files only compile as a unit — one commit.
- **Human reviewer criterion:** `bun dev` + backend: summary card appears while
  "Loading positions…" still shows, then treemap/table/charts hydrate; unknown
  wallet shows missing state; killing the backend after load shows the
  positions error box with summary intact. `bun format` + `bunx astro check`
  green.
- **Commit:** 0ea677a3b040c96538a61379e52768fd25a54db1

### 3. Full verification
- Backend checklist; frontend `bun format:check` + `bunx astro check`;
  spot-check wallet page for a known and an unknown trader.
- **Human reviewer criterion:** all green; page behaves as in task 2's
  criteria.
- **Commit:** (only if fixes needed)
