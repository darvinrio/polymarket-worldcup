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
