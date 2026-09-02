# Spec 004 — Dedicated wallet page (`/wallet/{wallet}`) + Vercel adapter

**Status:** Draft — awaiting human review
**Commits:** Human only. Commit reference column is filled in by the human after each review.
**Created:** 2026-09-02

---

## Overall task

Add a **dedicated, deep-linkable wallet page** at `/wallet/{wallet}` that reuses the same
single-trader PnL endpoints and rendering the inline drill panel uses today, and deploy the
frontend on Vercel with the official Vercel adapter.

1. **Vercel adapter + production API routing.** Install `@astrojs/vercel` and wire `adapter: vercel()`
   into `astro.config.mjs`. The frontend is built as Astro's default `output: "static"` (Astro ≥7:
   `hybrid` is gone, plain `static` handles this). Routes that ship `getStaticPaths` (the two blog
   routes) stay pre-rendered; every other existing page stays static; the new parameterized
   `wallet/[wallet].astro` route (no `getStaticPaths`) becomes an **on-demand serverless function**.
   Add `vercel.json` in `frontend/` so production `/api/*` requests reach the Litestar backend the
   same way the dev vite proxy does (the proxy in `astro.config.mjs` is dev-only and does not
   exist on Vercel).
2. **Wallet page + island.** `src/pages/wallet/[wallet].astro` shell + a new
   `src/components/WalletDetail.tsx` island that fetches the aggregate row and per-position
   breakdown in parallel through `/api` (existing `fetchUserTotalPnl` / `fetchUserPositionsPnl`
   client helpers), with the same loading / 404 / error UX as the drill panel but at page scale.
3. **Deep-link `/pnl` rankings → `/wallet`** (per TODO.md "Move from inpage wallet positions to
   dedicated wallet page"). Ranking rows become real links to `/wallet/{address}`; the inline
   drill-in state and `TraderDrillPanel.tsx` are removed as no longer used.

Context:

- Backend endpoints (`backend/controllers/user_pnl_controller.py`) and the frontend API client
  (`src/lib/api/userPnl.ts`) + types (`src/types/api/userPnl.ts`) already exist and are committed.
  This spec is frontend-only: no backend changes, no new payload shapes, no new API-client code.
- `TraderDrillPanel.tsx` renders exactly the content the wallet page needs (aggregate stats row +
  positions table, 404 "no resolved positions" state, close on Escape). The page reuses the same
  formatters (`formatWalletAddress`, `formatSignedUsdCompact`, `formatUsd`, `pnlPostFeeColor`,
  `truncateMiddle`) and the same fetch helpers — only the container changes from a click-open
  panel to a navigable route.
- `TraderRankingTable.tsx` currently supports click-to-drill via `onSelectTrader`. It is only used
  by `PnlDashboard`, and `PnlDashboard` is the only consumer of `TraderDrillPanel`. Replacing the
  click handler with a link therefore removes the panel entirely.
- Vercel deploy: monorepo — the Vercel project points its root directory at `frontend/`, so
  `vercel.json` lives there and the build command is the existing `bun run build`.

## Adjacent tasks (out of scope for this spec)

- Wallet page data beyond resolved-position PnL (open positions, order history, transaction
  explorer links, per-market breakdowns).
- Trader search box on `/pnl` — drill navigation stays row-click only.
- Pagination / CSV export of the positions table.
- PnL time series on the wallet page.
- Wiring KPI/dashboard widgets to the wallet page.
- Landing-page hero mention.
- Zero-config dev CORS: dev stays on the vite `/api` proxy; production uses the `vercel.json`
  rewrite (no CORS config added to the backend).

## TODO

| #   | Task                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Commit  |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| 1   | **Vercel adapter + `vercel.json`.** Add `@astrojs/vercel` via `bun add`, register `adapter: vercel()` in `astro.config.mjs` (existing `output` unset → stays default static/on-demand), and add `frontend/vercel.json` rewiring production `/api/*` → the deployed backend URL (placeholder constant below). No page changes. **Reviewer criterion:** `bunx astro check` clean, `bun run build` succeeds, `bun dev` still proxies `/api` to `http://localhost:8000`, every existing page renders unchanged.                                                                                                                                                                                                | ba17b11 |
| 2   | **Wallet page shell + island (data first).** `src/pages/wallet/[wallet].astro` (BaseLayout, back link → `/pnl`, `<WalletDetail client:load />`, on-demand — no `getStaticPaths`) and `src/components/WalletDetail.tsx` — parallel fetch of `fetchUserTotalPnl` + `fetchUserPositionsPnl`, states loading / loaded / missing (404 → "No resolved positions") / error, page header with full wallet address, aggregate stats row (PnL, PnL post-fee, positions), positions table reusing the drill panel's columns and formatters. **Reviewer criterion:** in `bun dev`, `/wallet/<real-address>` shows stats + positions; a bogus address shows the amber error / empty state; back link returns to `/pnl`. | 2c9821e |
| 3   | **Deep-link `/pnl` rankings.** `TraderRankingTable` rows become `<a href="/wallet/{address}">` (drop the `onSelectTrader`/`selectedTrader` interaction, keep row styling + keyboard access via the link); `PnlDashboard` removes its drill-in state and `TraderDrillPanel` import; delete `src/components/TraderDrillPanel.tsx`. **Reviewer criterion:** clicking any Top/Bottom row on `/pnl` navigates to `/wallet/<address>` and the row works with keyboard; no "Close"/Escape panel remains; `/pnl` page review.                                                                                                                                                                                      | 0cd367b |
| 4   | **Verification pass.** `bunx astro check`, `bun format`, `bun run build` (blog pre-rendered, `wallet/[wallet]` emitted as serverless route, no broken `/api` rewrites in production build), full visual pass light/dark + mobile, live drill-through from `/pnl` → `/wallet` with the backend running. Set the real backend URL in `vercel.json`; optional Vercel preview deploy.                                                                                                                                                                                                                                                                                                                          |         |

Execution is section by section; after each section the human reviews and commits before the next
section starts.

## Key decisions

- **Render model is deliberately mixed and minimal.** `output` stays unset (default `static`).
  Blog pages keep their `getStaticPaths` and pre-render; `wallet/[wallet].astro` ships no
  `getStaticPaths` and sets `export const prerender = false` so the Vercel adapter emits it as an
  on-demand serverless function — in Astro 7 static output a dynamic route without
  `getStaticPaths` still errors at build unless it opts out of prerendering (found during task 2;
  amends the original "no `getStaticPaths` alone" assumption). No other route changes behavior.
- **Client-side fetch reusing the existing API layer.** The page does not add backend or API-client
  code — it calls the two existing helpers (`fetchUserTotalPnl`, `fetchUserPositionsPnl`) from
  `src/lib/api/userPnl.ts`, which already handle 404 → null and schema validation. Astro's
  `Static` wrapper renders empty shell HTML with `client:load` hydration.
- **404 mapping stays identical to the drill panel.** Both endpoints return 404 when the trader
  has no resolved positions; `fetchJsonOrNull` maps that to `null`, and the island renders the
  "No resolved positions for 0x…" empty state rather than an error box. Any non-404 failure shows
  the amber error box with the backend-run hint, matching `PnlDashboard`.
- **Ranking rows are links, not state.** `TraderRankingTable` turns each row into an
  `<a href="/wallet/{address}">` (full address in the row `title`, truncated label in the cell,
  `whitespace-nowrap`). Keyboard accessibility comes from the native link (Tab + Enter), replacing
  the old `onKeyDown` handler. `PnlDashboard` drops `selectedTrader`, `handleCloseDrill`, and the
  `TraderDrillPanel` usage; the file is deleted.
- **Positions table on the page matches the drill panel exactly** — columns Position key, Token,
  Invested, Realized, Payout, Fee, PnL post-fee; `truncateMiddle` on key/`token_id`, tabular
  numerals, `border-border` hairlines, semantic green/red on the post-fee cell only (DESIGN.md
  §2.3). Order comes from the backend (`pnl_post_fee DESC`).
- **Page shell follows existing pages:** `BaseLayout` with title/description, `<main class="mx-auto
max-w-7xl px-6 py-10">`, `<h1>` page title "Wallet", back link "← Trader PnL" pointing to `/pnl`
  (mirroring the blog post back-link). No nav entry added to the header.
- **Wallet route param handling.** The `[wallet]` param arrives as the raw path segment; the
  island lowercases before the endpoints expect it (backend queries by `trader.lower()`). The page
  renders for any segment; the 404/empty states surface unknown addresses.
- **Accent budget / tokens unchanged.** No `theme.css` edits, no new palette values, header uses
  existing `border`/`ink` classes, back-link reuses the blog "← All posts" micro-label styling.
- **`vercel.json` is config-only at `frontend/` root** (the Vercel project's root directory). It
  rewrites `/api/:path*` to the deployed backend, preserving the query string and status. Dev is
  unaffected (vite proxy still wins in `bun dev`).

## Key constants

### Backend URL (placeholder, set before deploy)

| Key                    | Value                    | Purpose                              |
| ---------------------- | ------------------------ | ------------------------------------ |
| `BACKEND_URL` (Vercel) | `https://<backend-host>` | `vercel.json` rewrite target in §1   |
| dev upstream           | `http://localhost:8000`  | vite `/api` proxy target (unchanged) |

The rewrite maps `/api/user_pnl?trader=0x…` → `BACKEND_URL/user_pnl?trader=0x…` (prefix stripped,
query string preserved) for every backend path.

### Apex / add logic reused (unchanged)

| Constant            | Value / shape                            | Used by                            |
| ------------------- | ---------------------------------------- | ---------------------------------- |
| `WALLET_RE`         | `/^0x[0-9a-fA-F]{40}$/`                  | `formatWalletAddress` truncation   |
| wallet label        | `0x12345678…12345678` (10 + "…" + 8)     | ranking cell / page header (title) |
| Semantic PnL colors | `text-chart-2` gain, `text-chart-1` loss | post-fee cells (only)              |
| page container      | `max-w-7xl px-6 py-10`                   | `BaseLayout`, all pages            |

### Routes & files

| Path                                    | Type      | Purpose                                                    |
| --------------------------------------- | --------- | ---------------------------------------------------------- |
| `/wallet/{wallet}`                      | route     | dedicated trader PnL page, on-demand (no `getStaticPaths`) |
| `src/pages/wallet/[wallet].astro`       | page      | shell → `<WalletDetail client:load />` + back link         |
| `src/components/WalletDetail.tsx`       | island    | fetch + aggregate stats + positions table                  |
| `src/components/TraderRankingTable.tsx` | component | rows become links to `/wallet/{address}`                   |
| `src/components/PnlDashboard.tsx`       | island    | drop drill-in state / panel usage; keep charts + rankings  |
| `src/components/TraderDrillPanel.tsx`   | (removed) | superseded by the wallet page                              |
| `astro.config.mjs`                      | config    | + `adapter: vercel()`                                      |
| `vercel.json`                           | config    | production `/api/*` rewrite to the backend                 |
| `package.json`                          | deps      | + `@astrojs/vercel`                                        |

New dependencies: `@astrojs/vercel` only. No new API-client modules, no new types, no
`theme.css` changes.

## Verification checklist

- [ ] `bunx astro check` passes (0 errors / warnings / hints)
- [ ] `bun format` clean (`format:check` passes)
- [ ] `bun run build` succeeds; blog posts still pre-render; `wallet/[wallet]` present as an
      on-demand serverless artifact; no `/api/*` call falls through to the Vercel static router
- [ ] Dev `bun dev`: `/api` still proxies to `http://localhost:8000`; wallet page loads from backend
- [ ] `/wallet/<valid address>`: aggregate stats (PnL, PnL post-fee, positions) + positions table
      match the backend per-position rows (post-fee descending)
- [ ] `/wallet/<invalid/absent address>`: "No resolved positions" empty state (404), not an error
- [ ] Backend down / non-404 failure: amber error box with the backend-run hint
- [ ] `/pnl` Top/Bottom rows navigate to `/wallet/{address}` on click and on Enter; wallet cells
      never wrap; no "Close" panel / Escape behavior remains
- [ ] Deep link: direct browser load of `/wallet/{address}` works (hydration + fetch)
- [ ] `vercel.json` rewrite target set to the real backend URL; query strings preserved
- [ ] Visual pass light/dark + mobile: page and ranking rows follow tokens; no horizontal page
      scroll at 375 px; positions table scrolls inside its card
