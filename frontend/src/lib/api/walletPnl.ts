import type {
  WalletPnlBucket,
  WalletPnlPie,
  WalletPnlRanking,
  WalletPnlRow,
} from "../../types/api/walletPnl";
import {
  isRecord,
  parseFiniteNumber,
  parseInteger,
  parseList,
  parseString,
} from "./shared";

/**
 * Validates one unknown response element into a WalletPnlRow.
 *
 * @param value - Raw element from the JSON payload.
 * @param label - Field path used in error messages.
 * @returns A fully validated WalletPnlRow.
 * @throws Error when the element does not match the WalletPnlRow schema.
 */
function parseWalletPnlRow(value: unknown, label: string): WalletPnlRow {
  if (!isRecord(value)) {
    throw new Error(`${label}: expected an object`);
  }
  return {
    trader: parseString(value.trader, `${label}.trader`),
    pnl: parseFiniteNumber(value.pnl, `${label}.pnl`),
    pnl_post_fee: parseFiniteNumber(
      value.pnl_post_fee,
      `${label}.pnl_post_fee`,
    ),
    position_count: parseInteger(
      value.position_count,
      `${label}.position_count`,
    ),
    usd_fee: parseFiniteNumber(value.usd_fee, `${label}.usd_fee`),
    usd_on_resolution: parseFiniteNumber(
      value.usd_on_resolution,
      `${label}.usd_on_resolution`,
    ),
    usd_invested: parseFiniteNumber(
      value.usd_invested,
      `${label}.usd_invested`,
    ),
    usd_realized: parseFiniteNumber(
      value.usd_realized,
      `${label}.usd_realized`,
    ),
    buy_market_fills: parseInteger(
      value.buy_market_fills,
      `${label}.buy_market_fills`,
    ),
    sell_market_fills: parseInteger(
      value.sell_market_fills,
      `${label}.sell_market_fills`,
    ),
    buy_limit_fills: parseInteger(
      value.buy_limit_fills,
      `${label}.buy_limit_fills`,
    ),
    sell_limit_fills: parseInteger(
      value.sell_limit_fills,
      `${label}.sell_limit_fills`,
    ),
    buy_market_fills_usd: parseFiniteNumber(
      value.buy_market_fills_usd,
      `${label}.buy_market_fills_usd`,
    ),
    sell_market_fills_usd: parseFiniteNumber(
      value.sell_market_fills_usd,
      `${label}.sell_market_fills_usd`,
    ),
    buy_limit_fills_usd: parseFiniteNumber(
      value.buy_limit_fills_usd,
      `${label}.buy_limit_fills_usd`,
    ),
    sell_limit_fills_usd: parseFiniteNumber(
      value.sell_limit_fills_usd,
      `${label}.sell_limit_fills_usd`,
    ),
    split_count: parseInteger(value.split_count, `${label}.split_count`),
    merge_count: parseInteger(value.merge_count, `${label}.merge_count`),
    convert_count: parseInteger(value.convert_count, `${label}.convert_count`),
    transfer_count: parseInteger(
      value.transfer_count,
      `${label}.transfer_count`,
    ),
    split_count_usd: parseFiniteNumber(
      value.split_count_usd,
      `${label}.split_count_usd`,
    ),
    merge_count_usd: parseFiniteNumber(
      value.merge_count_usd,
      `${label}.merge_count_usd`,
    ),
    convert_count_usd: parseFiniteNumber(
      value.convert_count_usd,
      `${label}.convert_count_usd`,
    ),
    transfer_count_usd: parseFiniteNumber(
      value.transfer_count_usd,
      `${label}.transfer_count_usd`,
    ),
  };
}

/**
 * Validates one unknown response element into a WalletPnlBucket.
 *
 * @param value - Raw element from the JSON payload.
 * @param label - Field path used in error messages.
 * @returns A fully validated WalletPnlBucket.
 * @throws Error when the element does not match the WalletPnlBucket schema.
 */
function parseWalletPnlBucket(value: unknown, label: string): WalletPnlBucket {
  if (!isRecord(value)) {
    throw new Error(`${label}: expected an object`);
  }
  return {
    pnl_post_fee_bucket_low: parseFiniteNumber(
      value.pnl_post_fee_bucket_low,
      `${label}.pnl_post_fee_bucket_low`,
    ),
    pnl_post_fee_bucket_high: parseFiniteNumber(
      value.pnl_post_fee_bucket_high,
      `${label}.pnl_post_fee_bucket_high`,
    ),
    trader_count: parseInteger(value.trader_count, `${label}.trader_count`),
    trader_pct: parseFiniteNumber(value.trader_pct, `${label}.trader_pct`),
    pnl_post_fee_sum: parseFiniteNumber(
      value.pnl_post_fee_sum,
      `${label}.pnl_post_fee_sum`,
    ),
  };
}

/**
 * Validates one unknown response element into a WalletPnlPie.
 *
 * @param value - Raw element from the JSON payload.
 * @param label - Field path used in error messages.
 * @returns A fully validated WalletPnlPie.
 * @throws Error when the element does not match the WalletPnlPie schema.
 */
function parseWalletPnlPie(value: unknown, label: string): WalletPnlPie {
  if (!isRecord(value)) {
    throw new Error(`${label}: expected an object`);
  }
  return {
    pie_bucket: parseString(value.pie_bucket, `${label}.pie_bucket`),
    trader_count: parseInteger(value.trader_count, `${label}.trader_count`),
    trader_pct: parseFiniteNumber(value.trader_pct, `${label}.trader_pct`),
    pnl_post_fee_sum: parseFiniteNumber(
      value.pnl_post_fee_sum,
      `${label}.pnl_post_fee_sum`,
    ),
  };
}

/**
 * Validates the full /api/wallet_pnl_ranking response payload.
 *
 * @param value - Parsed JSON body of unknown shape.
 * @returns A validated ranking with top and bottom trader rows.
 * @throws Error when the payload does not match the WalletPnlRanking schema.
 */
export function parseWalletPnlRanking(value: unknown): WalletPnlRanking {
  if (!isRecord(value)) {
    throw new Error("wallet_pnl_ranking: expected an object");
  }
  return {
    top: parseList(value.top, "wallet_pnl_ranking.top", parseWalletPnlRow),
    bottom: parseList(
      value.bottom,
      "wallet_pnl_ranking.bottom",
      parseWalletPnlRow,
    ),
  };
}

/**
 * Validates the full /api/wallet_pnl_buckets response payload.
 *
 * @param value - Parsed JSON body of unknown shape.
 * @returns Validated PnL buckets.
 * @throws Error when the payload is not an array of WalletPnlBucket rows.
 */
export function parseWalletPnlBucketList(value: unknown): WalletPnlBucket[] {
  return parseList(value, "wallet_pnl_buckets", parseWalletPnlBucket);
}

/**
 * Validates the full /api/wallet_pnl_pie response payload.
 *
 * @param value - Parsed JSON body of unknown shape.
 * @returns Validated pie bands.
 * @throws Error when the payload is not an array of WalletPnlPie rows.
 */
export function parseWalletPnlPieList(value: unknown): WalletPnlPie[] {
  return parseList(value, "wallet_pnl_pie", parseWalletPnlPie);
}
