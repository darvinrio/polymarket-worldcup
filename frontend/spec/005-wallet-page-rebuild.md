# Spec 005 — Wallet page rebuild (cards, enriched table, custom 404)

**Status:** Complete
**Commits:** Human only. Each task's `Commit:` line is filled in by the human after review.
**Created:** 2026-09-04

---

## Overall task

Rebuild `/wallet/{wallet}` (frontend-only — backend, API contract, types untouched):

1. Remove the back link to `/pnl`.
2. The full wallet address becomes the page title (h1 + tab title), replacing "Wallet".
3. Split the single island card into three cards: wallet address, stats, positions table.
4. Positions table: drop `position_key` and `token_id` from visuals; show `question` and
   `token_outcome` instead; the question is a hyperlink to `/token/{token_id}` (route
   intentionally not built yet — lands on the new custom 404 page).
5. Address card gets a copy button plus external links to Polymarket and Polygonscan,
   using the existing svgs in `src/assets/logos` for icons.
6. Add a custom 404 page (`src/pages/404.astro`) served for unmatched routes.

## Adjacent tasks (out of scope for this spec)

- The `/token/{token_id}` page itself (positions link there; it 404s for now).
- Server-side 404 for bogus wallet addresses — the in-page "No resolved positions"
  empty state stays (404 → `null` via `fetchJsonOrNull`).
- Win/loss tinting of `token_outcome` vs `final_outcome` (plain text for now).
- Open/unresolved positions, pagination, search, ENS lookup.
- Extracting a shared `Card` component (only when a fourth consumer appears).

## TODO

### 1. Shell + three cards

- `src/pages/wallet/[wallet].astro`: delete the `← Trader PnL` back link; h1 becomes the
  full lowercased address (`break-all` so mobile wraps, no page-level horizontal scroll);
  `BaseLayout` title becomes the address (keeps the "Polymarket Explorer" suffix).
- `src/components/WalletDetail.tsx`: replace the single `figure` with three sibling cards
  using the existing card shell convention
  (`flex flex-col gap-3 rounded-xl border border-border bg-surface p-4 shadow-sm`):
  (a) **address card** — uppercase micro-label "Wallet address" + monospace full address;
  (b) **stats card** — the existing 3 stats (PnL, PnL post-fee, Positions), unchanged;
  (c) **positions card** — header "Resolved positions, ordered by post-fee PnL" above the
  unchanged 7-column table.
- States: loading = pulse text inside stats + positions cards; missing = notice in the
  positions card (full address), no stats card; error = amber box in the positions card.
- **Human reviewer criterion:** `/wallet/{addr}` shows no back link, the full address as
  h1 + tab title, three visually distinct cards, and the still-populated 7-column table;
  light/dark + 375px pass (no page-level horizontal scroll; address wraps).
- **Commit:** `5d8db73`

### 2. Address card actions

- Add to the address card: a copy button (React state, `navigator.clipboard.writeText`,
  transient "Copied" feedback ~1.5 s then revert) and two external links — Polymarket
  profile `https://polymarket.com/profile/{address}` and Polygonscan
  `https://polygonscan.com/address/{address}` — each `target="_blank" rel="noreferrer"`.
- Link icons come from `src/assets/logos` (Polymarket: `polymarket-light/dark.svg`;
  Polygonscan link uses `etherscan-light/dark.svg`). Embed as `<img>` with both theme
  variants (URL imports in the React island; Astro SVG components are `.astro`-only),
  toggled via `dark:hidden` / `hidden dark:block`.
- **Human reviewer criterion:** copy button copies the full address; both links open the
  correct Polymarket profile and Polygonscan address page in a new tab; icons swap with
  the theme toggle.
- **Commit:** `3f77339` (refined post-review: icon-only links + icon copy button)

### 3. Custom 404 page

- New `src/pages/404.astro` (prerendered, static output): BaseLayout, "Page not found"
  heading, one explanatory line, links to `/` and `/pnl`, token utilities only, plain
  page (function before theme).
- **Human reviewer criterion:** any unmatched route (e.g. `/nope`) renders the custom
  404 page, not Astro's default; `bun run build` emits it.
- **Commit:** `cd8d4c6`

### 4. Positions table rebuild

- Remove "Position key" and "Token" columns from the visuals.
- Add "Question" (left-aligned; the question text as an `<a href="/token/{token_id}">`,
  `title` = token_id, `text-accent` link color with focus ring) and "Token outcome"
  (plain text, left-aligned). Numeric columns keep right-alignment + `pnlPostFeeColor`.
- Row React key stays `POSITION_KEY` (kept in data, never rendered); `token_id` stays
  as the hyperlink target. Tuple contract untouched — no backend/type/parser changes.
- **Human reviewer criterion:** table shows Question + Token outcome + 5 numeric columns;
  clicking a question navigates to `/token/{token_id}` which renders the custom 404;
  `bunx astro check` and `bun format` clean.
- **Commit:** `9fced43` (refined post-review: question links plain `text-ink` without
  accent/hover; "Click a question to open its token page." hint added under the
  positions card header)

Execution is section by section; after each section the human reviews and commits
before the next section starts.

## Key decisions

- **One island, one fetch, unchanged contract.** All three cards render inside
  `WalletDetail.tsx` (single `WalletState` machine); `fetchJsonOrNull` 404 → null and the
  14-tuple `WalletPosition` type stay as-is; backend untouched.
- **h1 doubles as the address.** The address card repeats the full address in monospace
  with the actions — redundancy accepted per human review.
- **Card shells stay copy-paste** (no shared Card component) to match ChartCard /
  TraderRankingTable conventions; shell classes documented below.
- **Polymarket link uses `/profile/{address}`** (their real profile path), not the bare
  `/{address}` first mentioned. Polygonscan uses the Etherscan-family logo.
- **Logos as `<img>` with `dark:hidden` / `hidden dark:block`** — the svgs have fixed
  brand fills (not `currentColor`), and Astro SVG components are `.astro`-only, so URL
  imports + one img per theme variant is the island-friendly pattern.
- **404 page is prerendered** like every static route; the wallet route keeps
  `prerender = false` and its in-page empty state; no middleware introduced.
- **`position_key` stays in the payload** as the React row key only; `token_id` remains
  the hyperlink target; neither is rendered as text.

## Key constants

- Card shell: `flex min-w-0 flex-col gap-3 rounded-xl border border-border bg-surface p-4 shadow-sm`
  (header: title `text-sm font-semibold text-ink`, description `text-xs text-ink-muted`)
- External URLs: `https://polymarket.com/profile/{address}` ·
  `https://polygonscan.com/address/{address}`
- Copy feedback: inline "Copied" label, ~1.5 s, then revert
- 404 page: links to `/` and `/pnl`; no new tokens/colors
- Position tuple order (unchanged, see spec 001): position_key, token_id,
  settlement_value, final_shares, usd_fee, usd_on_resolution, usd_invested, usd_realized,
  pnl, pnl_post_fee, question, condition_id, token_outcome, final_outcome

## Verification checklist

- [x] `/wallet/{addr}`: no back link; full address h1 + tab title; three cards; stats +
      table populated from the single `/api/wallet/{wallet}` fetch
- [x] Address card: copy works; Polymarket + Polygonscan icons/links open correct pages,
      swap with dark mode (icon-only + icon copy button per post-review refinement)
- [x] Bogus address: in-page "No resolved positions" empty state (not an HTTP 404)
- [x] Unmatched route → custom 404; `/token/{token_id}` click → custom 404
- [x] `bunx astro check`, `bun format`, `bun run build`, `bun dev` proxy green
- [ ] Light/dark + 375px visual pass — final sweep pending human confirmation
