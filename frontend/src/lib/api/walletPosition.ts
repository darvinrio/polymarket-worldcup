import type {
  WalletPositionBucket,
  WalletPositionPie,
} from "../../types/api/walletPosition";
import {
  fetchJson,
  isRecord,
  parseFiniteNumber,
  parseInteger,
  parseList,
  parseString,
} from "./shared";

/**
 * Validates one unknown response element into a WalletPositionBucket.
 *
 * @param value - Raw element from the JSON payload.
 * @param label - Field path used in error messages.
 * @returns A fully validated WalletPositionBucket.
 * @throws Error when the element does not match the WalletPositionBucket schema.
 */
function parseWalletPositionBucket(
  value: unknown,
  label: string,
): WalletPositionBucket {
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
    position_count: parseInteger(
      value.position_count,
      `${label}.position_count`,
    ),
    position_pct: parseFiniteNumber(
      value.position_pct,
      `${label}.position_pct`,
    ),
    pnl_post_fee_sum: parseFiniteNumber(
      value.pnl_post_fee_sum,
      `${label}.pnl_post_fee_sum`,
    ),
  };
}

/**
 * Validates one unknown response element into a WalletPositionPie.
 *
 * @param value - Raw element from the JSON payload.
 * @param label - Field path used in error messages.
 * @returns A fully validated WalletPositionPie.
 * @throws Error when the element does not match the WalletPositionPie schema.
 */
function parseWalletPositionPie(
  value: unknown,
  label: string,
): WalletPositionPie {
  if (!isRecord(value)) {
    throw new Error(`${label}: expected an object`);
  }
  return {
    pie_bucket: parseString(value.pie_bucket, `${label}.pie_bucket`),
    position_count: parseInteger(
      value.position_count,
      `${label}.position_count`,
    ),
    position_pct: parseFiniteNumber(
      value.position_pct,
      `${label}.position_pct`,
    ),
    pnl_post_fee_sum: parseFiniteNumber(
      value.pnl_post_fee_sum,
      `${label}.pnl_post_fee_sum`,
    ),
  };
}

/**
 * Fetches and validates a single trader's position PnL buckets.
 *
 * @param wallet - Wallet address (hex) of the trader to look up.
 * @param signal - Optional abort signal forwarded to fetch.
 * @returns Position buckets ordered by lower bound ascending; empty array
 *   when the trader has no resolved positions.
 * @throws Error on non-2xx responses or schema mismatches.
 */
export async function fetchWalletPositionBuckets(
  wallet: string,
  signal?: AbortSignal,
): Promise<WalletPositionBucket[]> {
  const payload: unknown = await fetchJson(
    `/api/wallet/${encodeURIComponent(wallet)}/position_buckets`,
    signal,
  );
  return parseList(
    payload,
    "wallet_position_buckets",
    parseWalletPositionBucket,
  );
}

/**
 * Fetches and validates a single trader's position PnL pie bands.
 *
 * @param wallet - Wallet address (hex) of the trader to look up.
 * @param signal - Optional abort signal forwarded to fetch.
 * @returns Position pie bands ordered by position count descending; empty
 *   array when the trader has no resolved positions.
 * @throws Error on non-2xx responses or schema mismatches.
 */
export async function fetchWalletPositionPie(
  wallet: string,
  signal?: AbortSignal,
): Promise<WalletPositionPie[]> {
  const payload: unknown = await fetchJson(
    `/api/wallet/${encodeURIComponent(wallet)}/position_pie`,
    signal,
  );
  return parseList(payload, "wallet_position_pie", parseWalletPositionPie);
}
