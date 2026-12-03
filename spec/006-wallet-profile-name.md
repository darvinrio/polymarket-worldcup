# 006 — Wallet profile name from Polymarket Gamma

**Status:** Draft — awaiting human review
**Commits:** Human only. Commit references are filled in after each reviewed task.
**Created:** 2026-12-03

---

## Overall task

Show a human-readable trader name on the wallet page, next to the wallet
address. Source of truth is Polymarket's public Gamma profile endpoint,
documented in `docs/polymarket_api/user_profile.md`:

- Upstream: `GET https://gamma-api.polymarket.com/public-profile?address={wallet}`.
- Accepts a proxy wallet or user address; a valid address matches
  `^0x[a-fA-F0-9]{40}$`. Verified live: the doc's example address returns
  HTTP 200 with `name` = `Car`, `pseudonym` = `Peppery-Capital`,
  `displayUsernamePublic` = `true`; an unknown address returns HTTP 404 with
  `{"type":"not found error","error":"profile not found"}`.
- Gamma returns many fields beyond the documented schema (e.g. `takerTier`,
  `communityMod`), so the backend decoder must tolerate unknown fields.

The backend fetches that profile through a new service module, exposes it via
an additional `wallet_controller` route, and the existing wallet page island
fetches it as an independent slice. Display order is **name → pseudonym →
lowercased wallet address**. A missing or failing profile must never block or
break the PnL summary, distribution, or positions slices.

## Adjacent tasks (out of scope)

- Other profile fields: `profileImage`, `bio`, `xUsername`, `verifiedBadge`,
  `users`, tier/volume fields, `displayUsernamePublic` privacy logic.
- Server-rendering the name into the Astro `<h1>` / page title or metadata;
  the page keeps its current wallet-address heading and client-side data flow.
- Caching / rate limiting / retry policy for Gamma calls (plain request per
  page load in this spec; revisit if it becomes a load problem).
- Changes to `GET /wallet/{wallet}`, `/positions`, `/position_buckets`,
  `/position_pie` payloads, or any dbt model.
- Trader search, ENS resolution, address validation beyond the regex above.
- Production `/api/*` reverse-proxy configuration (`astro.config.mjs` proxy
  and `vercel.json` stay as-is).

## Key constants / config values

### Upstream (Polymarket Gamma)

- Base URL: `https://gamma-api.polymarket.com`
- Path: `/public-profile`, query parameter `address`, method `GET`.
- Timeout: 5 seconds total per request (log and fail closed on timeout).
- Query value: lowercased, regex-validated wallet address.
- Decoder response shape consumed: `name: str | null`, `pseudonym: str | null`;
  ignore all other response keys. Treat empty/whitespace-only strings as
  absent (normalize to null in the service).

### Backend

- New route: `GET /wallet/{wallet}/profile` (dev proxy:
  `GET /api/wallet/{wallet}/profile`), registered in `backend/main.py`.
- Response: one `WalletProfile` msgspec `Struct` in `backend/schemas.py` with
  two nullable string fields: `name`, `pseudonym`.
- Status mapping:
  - Gamma 200 → backend 200 with the struct (nulls where absent).
  - Gamma 404 → backend 404 (no public profile for that address).
  - Invalid address shape → backend 400, with no upstream call.
  - Gamma timeout / 5xx / network failure → backend 503, logged with loguru;
    no stack trace surfaced to the client.
- New service module `backend/services/polymarket_profile.py` owns the HTTP
  call and decoding; the controller only validates input and returns the
  struct. Add `httpx` as a direct dependency in `backend/pyproject.toml` and
  refresh `backend/uv.lock` (it is currently only a transitive Litestar dep).
- Use an async handler with an async HTTP client; do not block the Litestar
  event loop with a synchronous client.

### Frontend

- New type module `frontend/src/types/api/walletProfile.ts` mirroring the
  backend struct (`name`, `pseudonym`, both `string | null`).
- New API client `frontend/src/lib/api/walletProfile.ts` with a parser that
  validates the two fields using the existing `shared.ts` helpers, plus
  `fetchWalletProfile` against `/api/wallet/{wallet}/profile`.
- Profile fetch is an additional independent slice in `WalletDetail.tsx`,
  using the existing `AbortController` / cancellation pattern. Any non-2xx
  response (including 404/503) and any parse error means "no profile": fall
  back to the address with no error box and no effect on other slices.
- Display fallback: non-empty `name`, else non-empty `pseudonym`, else the
  lowercased wallet address already shown on the page.
- Styling tokens only, no new colors: reuse `text-ink`, `text-ink-muted`,
  `font-display`, and the shared `CARD_CLASSES` card shell already used in
  `WalletDetail.tsx`.

## TODO list

Each task ends in a human-verifiable state (a route or a page). Commit hashes
are recorded by the human after review. Do not proceed past a task without
explicit permission.

### 1. Backend: Gamma profile service and wallet route

- Add `httpx` as a direct backend dependency and refresh the lockfile.
- Add `WalletProfile` to `backend/schemas.py`; add the profile fetcher in
  `backend/services/polymarket_profile.py`; add
  `GET /wallet/{wallet}/profile` to `backend/controllers/wallet_controller.py`
  and register it in `backend/main.py`.
- No frontend changes in this task.

**Human reviewer criterion:** with the backend running (`uv run litestar
--app main:app run --reload`), `GET /wallet/0x7c3db723f1d4d8cb9c550095203b686cb11e5c6b/profile` returns
`{"name":"Car","pseudonym":"Peppery-Capital"}`; an unknown valid address
returns 404; a malformed address returns 400 without an upstream call; an
unreachable/timing-out Gamma returns 503 and a log line. Existing wallet routes
respond unchanged. Backend checklist green: `uv run ruff format .`,
`uv run ruff check . --fix`, `uv run ruff check .`, `uv run ty check`.

**Commit:** (pending human review)

### 2. Frontend: fetch and display the name (function first)

- Add the type and API client modules per the constants above.
- Add a `profile` slice to `WalletDetail.tsx` state, fetched alongside the
  existing summary/distribution/positions slices with the same abort logic.
- Render the resolved name as a plain text line above the monospace address in
  the existing address card. No error UI for profile failures; the address
  remains visible at all times.

**Human reviewer criterion:** `bun dev` + backend running: the example wallet
page shows `Car` above `0x7c3d…c6b`; a wallet whose Gamma response has no
`name` shows its `pseudonym`; a wallet with no profile (404) or a Gamma
outage (503) shows only the address, while stats, distribution and positions
still load. Navigating between wallets resets the name correctly (no stale
name from the previous address). `bun format` and `bunx astro check` green.

**Commit:** (pending human review)

### 3. Presentation polish and full verification

- Promote the resolved name to the primary label of the address card
  (`font-display` / larger text) and de-emphasize the address as secondary,
  keeping the card layout stable while the profile request is in flight
  (no visible jump when the name arrives). No new fields, colors, or links.
- Re-run the full backend checklist, `bun format`, `bunx astro check`, and
  spot-check the known-name, pseudonym-only, and no-profile wallets from
  task 2.

**Human reviewer criterion:** the name reads as the page's primary identity
for a known trader; address-only wallets look unchanged; no layout shift on
profile load; all checks green.

**Commit:** (pending human review)
