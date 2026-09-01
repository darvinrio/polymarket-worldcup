/**
 * Types mirroring the backend `UserPnl*` msgspec schemas
 * (see `backend/schemas.py` and `backend/controllers/user_pnl_controller.py`).
 */

/** Aggregate post-fee PnL for a single trader. */
export interface UserPnlRow {
  /** Wallet address (hex) of the trader. */
  trader: string;
  /** Aggregate PnL before fees, in USD. */
  pnl: number;
  /** Aggregate PnL after fees, in USD. */
  pnl_post_fee: number;
  /** Number of resolved positions contributing to the PnL. */
  position_count: number;
}

/** Top and bottom traders by aggregate post-fee PnL. */
export interface UserPnlRanking {
  /** The 10 most profitable traders, best first. */
  top: UserPnlRow[];
  /** The 10 least profitable traders, worst first. */
  bottom: UserPnlRow[];
}

/** One signed power-of-10 PnL bucket with a formatted range label. */
export interface UserPnlBucket {
  /** Sign of the bucket's post-fee PnL: -1, 0, or 1. */
  pnl_post_fee_sign: number;
  /** Signed log10 position of the bucket on the PnL axis. */
  pnl_post_fee_signed_log10: number;
  /** Inclusive lower bound of the bucket in USD. */
  pnl_post_fee_bucket_low: number;
  /** Exclusive upper bound of the bucket in USD. */
  pnl_post_fee_bucket_high: number;
  /** Human-readable range label, e.g. "$-1k to $-100". */
  bucket_range: string;
  /** Number of traders falling into the bucket. */
  trader_count: number;
  /** Share of all traders in the bucket, in percent. */
  trader_pct: number;
  /** Sum of post-fee PnL across traders in the bucket, in USD. */
  pnl_post_fee_sum: number;
}

/** One coarse gain/loss band over post-fee user PnL. */
export interface UserPnlPie {
  /** Human-readable band label. */
  pie_bucket: string;
  /** Number of traders falling into the band. */
  trader_count: number;
  /** Share of all traders in the band, in percent. */
  trader_pct: number;
  /** Sum of post-fee PnL across traders in the band, in USD. */
  pnl_post_fee_sum: number;
}

/** PnL breakdown of a single resolved position. */
export interface UserPositionPnl {
  /** Unique key identifying the position. */
  position_key: string;
  /** CLOB token id of the position's outcome asset. */
  token_id: string;
  /** Settlement value per share at resolution, in USD. */
  settlement_value: number;
  /** Shares held at resolution. */
  final_shares: number;
  /** Fees paid on the position, in USD. */
  usd_fee: number;
  /** Payout received at resolution, in USD. */
  usd_on_resolution: number;
  /** Total USD invested into the position. */
  usd_invested: number;
  /** USD realized from trades before resolution. */
  usd_realized: number;
  /** PnL of the position before fees, in USD. */
  pnl: number;
  /** PnL of the position after fees, in USD. */
  pnl_post_fee: number;
}
