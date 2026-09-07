/**
 * Types mirroring the backend `WalletPositionBucket` / `WalletPositionPie`
 * msgspec schemas (see `backend/schemas.py` and
 * `backend/controllers/wallet_controller.py`).
 */

/** One signed power-of-10 PnL bucket over a trader's positions. */
export interface WalletPositionBucket {
  /** Inclusive lower bound of the bucket in USD. */
  pnl_post_fee_bucket_low: number;
  /** Exclusive upper bound of the bucket in USD. */
  pnl_post_fee_bucket_high: number;
  /** Number of positions falling into the bucket. */
  position_count: number;
  /** Share of all of the trader's positions in the bucket, in percent. */
  position_pct: number;
  /** Sum of post-fee PnL across positions in the bucket, in USD. */
  pnl_post_fee_sum: number;
}

/** One coarse gain/loss band over a trader's positions. */
export interface WalletPositionPie {
  /** Human-readable band label. */
  pie_bucket: string;
  /** Number of positions falling into the band. */
  position_count: number;
  /** Share of all of the trader's positions in the band, in percent. */
  position_pct: number;
  /** Sum of post-fee PnL across positions in the band, in USD. */
  pnl_post_fee_sum: number;
}
