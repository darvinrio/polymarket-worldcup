import type {
  UserPnlBucket,
  UserPnlPie,
  UserPnlRanking,
  UserPnlRow,
} from "../../types/api/userPnl";
import {
  fetchJson,
  isRecord,
  parseFiniteNumber,
  parseInteger,
  parseList,
  parseString,
} from "./shared";

/**
 * Validates one unknown response element into a UserPnlRow.
 *
 * @param value - Raw element from the JSON payload.
 * @param label - Field path used in error messages.
 * @returns A fully validated UserPnlRow.
 * @throws Error when the element does not match the UserPnlRow schema.
 */
function parseUserPnlRow(value: unknown, label: string): UserPnlRow {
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
 * Validates one unknown response element into a UserPnlBucket.
 *
 * @param value - Raw element from the JSON payload.
 * @param label - Field path used in error messages.
 * @returns A fully validated UserPnlBucket.
 * @throws Error when the element does not match the UserPnlBucket schema.
 */
function parseUserPnlBucket(value: unknown, label: string): UserPnlBucket {
  if (!isRecord(value)) {
    throw new Error(`${label}: expected an object`);
  }
  return {
    pnl_post_fee_sign: parseFiniteNumber(
      value.pnl_post_fee_sign,
      `${label}.pnl_post_fee_sign`,
    ),
    pnl_post_fee_signed_log10: parseFiniteNumber(
      value.pnl_post_fee_signed_log10,
      `${label}.pnl_post_fee_signed_log10`,
    ),
    pnl_post_fee_bucket_low: parseFiniteNumber(
      value.pnl_post_fee_bucket_low,
      `${label}.pnl_post_fee_bucket_low`,
    ),
    pnl_post_fee_bucket_high: parseFiniteNumber(
      value.pnl_post_fee_bucket_high,
      `${label}.pnl_post_fee_bucket_high`,
    ),
    bucket_range: parseString(value.bucket_range, `${label}.bucket_range`),
    trader_count: parseInteger(value.trader_count, `${label}.trader_count`),
    trader_pct: parseFiniteNumber(value.trader_pct, `${label}.trader_pct`),
    pnl_post_fee_sum: parseFiniteNumber(
      value.pnl_post_fee_sum,
      `${label}.pnl_post_fee_sum`,
    ),
  };
}

/**
 * Validates one unknown response element into a UserPnlPie.
 *
 * @param value - Raw element from the JSON payload.
 * @param label - Field path used in error messages.
 * @returns A fully validated UserPnlPie.
 * @throws Error when the element does not match the UserPnlPie schema.
 */
function parseUserPnlPie(value: unknown, label: string): UserPnlPie {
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
 * Validates the full /api/user_pnl_ranking response payload.
 *
 * @param value - Parsed JSON body of unknown shape.
 * @returns A validated ranking with top and bottom trader rows.
 * @throws Error when the payload does not match the UserPnlRanking schema.
 */
export function parseUserPnlRanking(value: unknown): UserPnlRanking {
  if (!isRecord(value)) {
    throw new Error("user_pnl_ranking: expected an object");
  }
  return {
    top: parseList(value.top, "user_pnl_ranking.top", parseUserPnlRow),
    bottom: parseList(value.bottom, "user_pnl_ranking.bottom", parseUserPnlRow),
  };
}

/**
 * Validates the full /api/user_pnl_buckets response payload.
 *
 * @param value - Parsed JSON body of unknown shape.
 * @returns Validated PnL buckets.
 * @throws Error when the payload is not an array of UserPnlBucket rows.
 */
export function parseUserPnlBucketList(value: unknown): UserPnlBucket[] {
  return parseList(value, "user_pnl_buckets", parseUserPnlBucket);
}

/**
 * Validates the full /api/user_pnl_pie response payload.
 *
 * @param value - Parsed JSON body of unknown shape.
 * @returns Validated pie bands.
 * @throws Error when the payload is not an array of UserPnlPie rows.
 */
export function parseUserPnlPieList(value: unknown): UserPnlPie[] {
  return parseList(value, "user_pnl_pie", parseUserPnlPie);
}

/**
 * Fetches top and bottom traders by post-fee PnL from the backend.
 *
 * @param signal - Optional abort signal forwarded to fetch.
 * @returns Validated ranking of the 10 most and 10 least profitable traders.
 * @throws Error on non-2xx responses or schema mismatches.
 */
export async function fetchUserPnlRanking(
  signal?: AbortSignal,
): Promise<UserPnlRanking> {
  const payload: unknown = await fetchJson("/api/user_pnl_ranking", signal);
  return parseUserPnlRanking(payload);
}

/**
 * Fetches signed power-of-10 PnL buckets for the histogram from the backend.
 *
 * @param signal - Optional abort signal forwarded to fetch.
 * @returns Validated buckets ordered by lower bound ascending.
 * @throws Error on non-2xx responses or schema mismatches.
 */
export async function fetchUserPnlBuckets(
  signal?: AbortSignal,
): Promise<UserPnlBucket[]> {
  const payload: unknown = await fetchJson("/api/user_pnl_buckets", signal);
  return parseUserPnlBucketList(payload);
}

/**
 * Fetches coarse gain/loss bands for the PnL pie chart from the backend.
 *
 * @param signal - Optional abort signal forwarded to fetch.
 * @returns Validated bands ordered by trader count descending.
 * @throws Error on non-2xx responses or schema mismatches.
 */
export async function fetchUserPnlPie(
  signal?: AbortSignal,
): Promise<UserPnlPie[]> {
  const payload: unknown = await fetchJson("/api/user_pnl_pie", signal);
  return parseUserPnlPieList(payload);
}
