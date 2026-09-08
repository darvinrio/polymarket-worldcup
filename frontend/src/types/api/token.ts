/**
 * Types mirroring the backend token msgspec schemas
 * (see `backend/schemas.py` and `backend/controllers/token_controller.py`).
 */

/** One 5-minute OHLC price candle for a token. */
export interface TokenCandle {
  /** Start of the 5-minute bucket (UTC timestamp string). */
  bucket_start: string;
  /** Opening price of the bucket, in USDC per share. */
  open: number;
  /** Highest traded price in the bucket, in USDC per share. */
  high: number;
  /** Lowest traded price in the bucket, in USDC per share. */
  low: number;
  /** Closing price of the bucket, in USDC per share. */
  close: number;
  /** Number of trade entries aggregated into the candle. */
  n_entries: number;
}

/** One token's market metadata row from `stg_wc_markets`. */
export interface TokenMarket {
  /** Polymarket CLOB token id. */
  token_id: string;
  /** Market question text. */
  question: string;
  /** Human-readable event/market name. */
  event_market_name: string;
  /** Event/market identifier. */
  event_market_id: string | null;
  /** Condition id shared by the token and its complement. */
  condition_id: string;
  /** Comma-separated market tags. */
  tags: string;
  /** Whether the market is a neg-risk market. */
  neg_risk: boolean;
  /** Market start timestamp, or null when unknown. */
  market_start_time: string | null;
  /** Market end timestamp, or null when unknown. */
  market_end_time: string | null;
  /** Resolution timestamp, or null when the market is unresolved. */
  resolved_on_timestamp: string | null;
  /** Order-book close timestamp, or null when unknown. */
  orders_end_time: string | null;
  /** Winning outcome on resolution, or null when unresolved. */
  final_outcome: string | null;
  /** Outcome this token pays out on (Yes/No), or null when unknown. */
  token_outcome: string | null;
  /** Settlement value on resolution, or null when unresolved. */
  settlement_value: number | null;
}

/** A token's market metadata plus the complementary token of its market. */
export interface TokenDetail {
  /** The requested token. */
  token: TokenMarket;
  /** The other token sharing the same condition id. */
  complementary: TokenMarket;
}

/** One hour of trading activity for a token. */
export interface TokenHourlyMetric {
  /** Start of the hourly bucket (UTC timestamp string). */
  bucket_start: string;
  /** Distinct traders who traded the token during the hour. */
  active_traders: number;
  /** Traders whose first-ever trade on this token fell in the hour. */
  new_traders: number;
  /** Shares notional traded during the hour. */
  volume_shares_notional: number;
  /** USD traded during the hour. */
  volume_usd: number;
}

/** One trader's PnL restricted to a single token. */
export interface TokenTraderRankRow {
  /** Wallet address (hex) of the trader. */
  trader: string;
  /** PnL on this token before fees, in USD. */
  pnl: number;
  /** PnL on this token after fees, in USD. */
  pnl_post_fee: number;
}

/** Top and bottom traders by post-fee PnL on one token. */
export interface TokenTraderRanking {
  /** The 10 most profitable traders on the token, best first. */
  top: TokenTraderRankRow[];
  /** The 10 least profitable traders on the token, worst first. */
  bottom: TokenTraderRankRow[];
}
