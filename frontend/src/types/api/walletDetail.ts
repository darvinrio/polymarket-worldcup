/**
 * Types mirroring the backend `WalletDetail` msgspec schema
 * (see `backend/schemas.py` and `backend/controllers/wallet_controller.py`).
 *
 * Positions travel as compact arrays of tuples instead of per-key objects
 * (tag order below is fixed and documented in spec 001).
 */

/** Aggregate post-fee PnL for a single trader. */
export interface WalletSummary {
  /** Wallet address (hex) of the trader. */
  trader: string;
  /** Aggregate PnL before fees, in USD. */
  pnl: number;
  /** Aggregate PnL after fees, in USD. */
  pnl_post_fee: number;
  /** Number of resolved positions contributing to the PnL. */
  position_count: number;
}

/** Tag index of the position key (0) inside a `WalletPosition` tuple. */
export const POSITION_KEY = 0;
/** Tag index of the token id (1) inside a `WalletPosition` tuple. */
export const TOKEN_ID = 1;
/** Tag index of the settlement value (2) inside a `WalletPosition` tuple. */
export const SETTLEMENT_VALUE = 2;
/** Tag index of the final shares (3) inside a `WalletPosition` tuple. */
export const FINAL_SHARES = 3;
/** Tag index of the USD fee (4) inside a `WalletPosition` tuple. */
export const USD_FEE = 4;
/** Tag index of the USD on resolution (5) inside a `WalletPosition` tuple. */
export const USD_ON_RESOLUTION = 5;
/** Tag index of the USD invested (6) inside a `WalletPosition` tuple. */
export const USD_INVESTED = 6;
/** Tag index of the USD realized (7) inside a `WalletPosition` tuple. */
export const USD_REALIZED = 7;
/** Tag index of the PnL (8) inside a `WalletPosition` tuple. */
export const PNL = 8;
/** Tag index of the post-fee PnL (9) inside a `WalletPosition` tuple. */
export const PNL_POST_FEE = 9;
/** Tag index of the market question (10) inside a `WalletPosition` tuple. */
export const QUESTION = 10;
/** Tag index of the condition id (11) inside a `WalletPosition` tuple. */
export const CONDITION_ID = 11;
/** Tag index of the token outcome (12) inside a `WalletPosition` tuple. */
export const TOKEN_OUTCOME = 12;
/** Tag index of the final outcome (13) inside a `WalletPosition` tuple. */
export const FINAL_OUTCOME = 13;

/**
 * One resolved position as a fixed 14-value tuple. Tag order matches columns
 * 0–13 above (see spec 001 "Position tuple — fixed tag order (14 values)").
 */
export type WalletPosition = [
  string, // position_key
  string, // token_id
  number, // settlement_value
  number, // final_shares
  number, // usd_fee
  number, // usd_on_resolution
  number, // usd_invested
  number, // usd_realized
  number, // pnl
  number, // pnl_post_fee
  string, // question
  string, // condition_id
  string, // token_outcome
  string, // final_outcome
];

/** Combined aggregate and per-position payload for the wallet page. */
export interface WalletDetailPayload {
  /** Aggregate PnL row for the trader. */
  user: WalletSummary;
  /** Per-position tuples, post-fee PnL descending (backend order). */
  positions: WalletPosition[];
}
