/**
 * Types mirroring the backend `DailyVolume` msgspec schema
 * (see `backend/schemas.py` and `backend/controllers/volume_controller.py`).
 */

/** One row of daily trade volumes in notional shares and USD, scoped by CLOB flow. */
export interface DailyVolume {
  /** Metric date as an ISO string, e.g. "2024-05-01". */
  metric_date: string;
  /** Daily traded volume in shares notional, all venues. */
  volume_notional: number;
  /** Daily traded volume in USD, all venues. */
  volume_usd: number;
  /** Daily traded volume in shares notional, CLOB full orders. */
  clob_volume_notional: number;
  /** Daily traded volume in USD, CLOB only. */
  clob_volume_usd: number;
  /** Daily CLOB full-order buy volume in shares notional. */
  clob_full_order_buy_volume_notional: number;
  /** Daily CLOB full-order buy volume in USD. */
  clob_full_order_buy_volume_usd: number;
  /** Daily CLOB full-order sell volume in shares notional. */
  clob_full_order_sell_volume_notional: number;
  /** Daily CLOB full-order sell volume in USD. */
  clob_full_order_sell_volume_usd: number;
  /** Daily CLOB full-order volume (buy + sell) in shares notional. */
  clob_full_order_volume_notional: number;
  /** Daily CLOB full-order volume (buy + sell) in USD. */
  clob_full_order_volume_usd: number;
  /** Daily CLOB split-buy volume in shares notional. */
  clob_split_buy_volume_notional: number;
  /** Daily CLOB split-buy volume in USD. */
  clob_split_buy_volume_usd: number;
  /** Daily CLOB merge-sell volume in shares notional. */
  clob_merge_sell_volume_notional: number;
  /** Daily CLOB merge-sell volume in USD. */
  clob_merge_sell_volume_usd: number;
  /** Daily CLOB extended-buy volume in shares notional. */
  clob_extended_buy_volume_notional: number;
  /** Daily CLOB extended-buy volume in USD. */
  clob_extended_buy_volume_usd: number;
  /** Daily CLOB extended-sell volume in shares notional. */
  clob_extended_sell_volume_notional: number;
  /** Daily CLOB extended-sell volume in USD. */
  clob_extended_sell_volume_usd: number;
  /** Daily CLOB extended volume in shares notional. */
  clob_extended_volume_notional: number;
  /** Daily CLOB extended volume in USD. */
  clob_extended_volume_usd: number;
}
