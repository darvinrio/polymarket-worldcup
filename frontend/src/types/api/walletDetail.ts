/**
 * Types mirroring the backend `WalletDetail` msgspec schema
 * (see `backend/schemas.py` and `backend/controllers/wallet_controller.py`).
 *
 * Positions travel as compact arrays of tuples instead of per-key objects
 * (tag order below is fixed and documented in spec 001).
 */

/** Aggregate PnL and activity for a single trader. */
export interface WalletSummary {
  /** Wallet address (hex) of the trader. */
  trader: string;
  /** Aggregate PnL before fees, in USD. */
  pnl: number;
  /** Aggregate PnL after fees, in USD. */
  pnl_post_fee: number;
  /** Number of resolved positions contributing to the PnL. */
  position_count: number;
  /** Aggregate fees paid, in USD. */
  usd_fee: number;
  /** Aggregate payout received on market resolution, in USD. */
  usd_on_resolution: number;
  /** Aggregate USD invested into positions, in USD. */
  usd_invested: number;
  /** Aggregate USD realized from sells before resolution, in USD. */
  usd_realized: number;
  /** Number of market-order buy fills. */
  buy_market_fills: number;
  /** Number of market-order sell fills. */
  sell_market_fills: number;
  /** Number of limit-order buy fills. */
  buy_limit_fills: number;
  /** Number of limit-order sell fills. */
  sell_limit_fills: number;
  /** USD notional of market-order buy fills. */
  buy_market_fills_usd: number;
  /** USD notional of market-order sell fills. */
  sell_market_fills_usd: number;
  /** USD notional of limit-order buy fills. */
  buy_limit_fills_usd: number;
  /** USD notional of limit-order sell fills. */
  sell_limit_fills_usd: number;
  /** Number of distinct split transactions. */
  split_count: number;
  /** Number of distinct merge transactions. */
  merge_count: number;
  /** Number of distinct convert transactions. */
  convert_count: number;
  /** Number of distinct transfer transactions. */
  transfer_count: number;
  /** USD notional of split transactions. */
  split_count_usd: number;
  /** USD notional of merge transactions. */
  merge_count_usd: number;
  /** USD notional of convert transactions. */
  convert_count_usd: number;
  /** USD notional of transfer transactions. */
  transfer_count_usd: number;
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
/** Tag index of the market-order fill count (10) inside a `WalletPosition` tuple. */
export const BUY_MARKET_FILLS = 10;
/** Tag index of the market-order sell fill count (11) inside a `WalletPosition` tuple. */
export const SELL_MARKET_FILLS = 11;
/** Tag index of the limit-order buy fill count (12) inside a `WalletPosition` tuple. */
export const BUY_LIMIT_FILLS = 12;
/** Tag index of the limit-order sell fill count (13) inside a `WalletPosition` tuple. */
export const SELL_LIMIT_FILLS = 13;
/** Tag index of the market-order buy fill USD (14) inside a `WalletPosition` tuple. */
export const BUY_MARKET_FILLS_USD = 14;
/** Tag index of the market-order sell fill USD (15) inside a `WalletPosition` tuple. */
export const SELL_MARKET_FILLS_USD = 15;
/** Tag index of the limit-order buy fill USD (16) inside a `WalletPosition` tuple. */
export const BUY_LIMIT_FILLS_USD = 16;
/** Tag index of the limit-order sell fill USD (17) inside a `WalletPosition` tuple. */
export const SELL_LIMIT_FILLS_USD = 17;
/** Tag index of the distinct split transaction count (18) inside a `WalletPosition` tuple. */
export const SPLIT_COUNT = 18;
/** Tag index of the distinct merge transaction count (19) inside a `WalletPosition` tuple. */
export const MERGE_COUNT = 19;
/** Tag index of the distinct convert transaction count (20) inside a `WalletPosition` tuple. */
export const CONVERT_COUNT = 20;
/** Tag index of the distinct transfer transaction count (21) inside a `WalletPosition` tuple. */
export const TRANSFER_COUNT = 21;
/** Tag index of the split transaction USD (22) inside a `WalletPosition` tuple. */
export const SPLIT_COUNT_USD = 22;
/** Tag index of the merge transaction USD (23) inside a `WalletPosition` tuple. */
export const MERGE_COUNT_USD = 23;
/** Tag index of the convert transaction USD (24) inside a `WalletPosition` tuple. */
export const CONVERT_COUNT_USD = 24;
/** Tag index of the transfer transaction USD (25) inside a `WalletPosition` tuple. */
export const TRANSFER_COUNT_USD = 25;
/** Tag index of the market question (26) inside a `WalletPosition` tuple. */
export const QUESTION = 26;
/** Tag index of the condition id (27) inside a `WalletPosition` tuple. */
export const CONDITION_ID = 27;
/** Tag index of the token outcome (28) inside a `WalletPosition` tuple. */
export const TOKEN_OUTCOME = 28;
/** Tag index of the final outcome (29) inside a `WalletPosition` tuple. */
export const FINAL_OUTCOME = 29;

/**
 * One resolved position as a fixed 30-value tuple. Tag order matches columns
 * 0–29 above (see spec 001 "Position tuple — fixed tag order").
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
  number, // buy_market_fills
  number, // sell_market_fills
  number, // buy_limit_fills
  number, // sell_limit_fills
  number, // buy_market_fills_usd
  number, // sell_market_fills_usd
  number, // buy_limit_fills_usd
  number, // sell_limit_fills_usd
  number, // split_count
  number, // merge_count
  number, // convert_count
  number, // transfer_count
  number, // split_count_usd
  number, // merge_count_usd
  number, // convert_count_usd
  number, // transfer_count_usd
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
