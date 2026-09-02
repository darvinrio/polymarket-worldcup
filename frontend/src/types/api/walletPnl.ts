/**
 * Types mirroring the backend `WalletPnl*` msgspec schemas
 * (see `backend/schemas.py` and `backend/controllers/wallet_pnl_controller.py`).
 */

/** Aggregate post-fee PnL for a single trader. */
export interface WalletPnlRow {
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
export interface WalletPnlRanking {
  /** The 10 most profitable traders, best first. */
  top: WalletPnlRow[];
  /** The 10 least profitable traders, worst first. */
  bottom: WalletPnlRow[];
}

/** One signed power-of-10 PnL bucket with a formatted range label. */
export interface WalletPnlBucket {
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
export interface WalletPnlPie {
  /** Human-readable band label. */
  pie_bucket: string;
  /** Number of traders falling into the band. */
  trader_count: number;
  /** Share of all traders in the band, in percent. */
  trader_pct: number;
  /** Sum of post-fee PnL across traders in the band, in USD. */
  pnl_post_fee_sum: number;
}
