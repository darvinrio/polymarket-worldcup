/**
 * Types mirroring the backend `WalletPnl*` msgspec schemas
 * (see `backend/schemas.py` and `backend/controllers/wallet_pnl_controller.py`).
 */

/** Aggregate PnL and activity for a single trader. */
export interface WalletPnlRow {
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

/** Top and bottom traders by aggregate post-fee PnL. */
export interface WalletPnlRanking {
  /** The 10 most profitable traders, best first. */
  top: WalletPnlRow[];
  /** The 10 least profitable traders, worst first. */
  bottom: WalletPnlRow[];
}

/** One signed power-of-10 PnL bucket. */
export interface WalletPnlBucket {
  /** Inclusive lower bound of the bucket in USD. */
  pnl_post_fee_bucket_low: number;
  /** Exclusive upper bound of the bucket in USD. */
  pnl_post_fee_bucket_high: number;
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
