import type { DailyKpi } from "../../types/api/dailyKpi";
import type { DailyOi } from "../../types/api/openInterest";
import type {
  WalletPnlBucket,
  WalletPnlPie,
  WalletPnlRanking,
  WalletPnlRow,
} from "../../types/api/walletPnl";
import {
  fetchJson,
  isRecord,
  parseFiniteNumber,
  parseInteger,
  parseList,
  parseString,
} from "./shared";

/** All numeric fields of a DailyKpi row, used for runtime validation. */
const NUMERIC_FIELDS: readonly (keyof Omit<DailyKpi, "metric_date">)[] = [
  "dau",
  "new_users",
  "returning_users",
  "total_users",
  "volume_shares_notional",
  "volume_usd",
  "clob_dau",
  "clob_new_users",
  "clob_returning_users",
  "clob_total_users",
  "clob_volume_shares_notional",
  "clob_volume_usd",
];

/** Shape a serialized `metric_date` must match, e.g. "2024-05-01". */
const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Validates and converts one unknown response element into a DailyKpi.
 *
 * @param value - Raw element from the JSON array.
 * @param index - Element position, used in error messages.
 * @returns A fully validated DailyKpi row.
 * @throws Error when the element does not match the DailyKpi schema.
 */
function parseDailyKpiRow(value: unknown, index: number): DailyKpi {
  if (!isRecord(value)) {
    throw new Error(`overall_daily_kpi[${index}]: expected an object`);
  }
  if (
    typeof value.metric_date !== "string" ||
    !ISO_DATE_PATTERN.test(value.metric_date)
  ) {
    throw new Error(
      `overall_daily_kpi[${index}].metric_date: expected an ISO date string`,
    );
  }
  const row: DailyKpi = {
    metric_date: value.metric_date,
    dau: 0,
    new_users: 0,
    returning_users: 0,
    total_users: 0,
    volume_shares_notional: 0,
    volume_usd: 0,
    clob_dau: 0,
    clob_new_users: 0,
    clob_returning_users: 0,
    clob_total_users: 0,
    clob_volume_shares_notional: 0,
    clob_volume_usd: 0,
  };
  for (const field of NUMERIC_FIELDS) {
    row[field] = parseFiniteNumber(
      value[field],
      `overall_daily_kpi[${index}].${String(field)}`,
    );
  }
  return row;
}

/**
 * Validates the full /api/overall_daily_kpi response payload.
 *
 * @param value - Parsed JSON body of unknown shape.
 * @returns Validated rows sorted ascending by metric_date.
 * @throws Error when the payload is not an array of DailyKpi rows.
 */
export function parseOverallDailyKpiList(value: unknown): DailyKpi[] {
  if (!Array.isArray(value)) {
    throw new Error("overall_daily_kpi: expected an array response");
  }
  return value
    .map((row, index) => parseDailyKpiRow(row, index))
    .sort((a, b) => a.metric_date.localeCompare(b.metric_date));
}

/**
 * Fetches daily KPI rows from the backend via the dev-server API proxy.
 *
 * @param signal - Optional abort signal forwarded to fetch.
 * @returns Validated rows sorted ascending by metric_date.
 * @throws Error on non-2xx responses or schema mismatches.
 */
export async function fetchOverallDailyKpi(
  signal?: AbortSignal,
): Promise<DailyKpi[]> {
  const payload: unknown = await fetchJson("/api/overall_daily_kpi", signal);
  return parseOverallDailyKpiList(payload);
}

/**
 * Validates one unknown response element into a DailyOi. Also used by the
 * token-scoped open-interest endpoint, which ships the identical shape.
 *
 * @param value - Raw element from the JSON array.
 * @param label - Field path used in error messages.
 * @returns A fully validated DailyOi row.
 * @throws Error when the element does not match the DailyOi schema.
 */
export function parseDailyOiRow(value: unknown, label: string): DailyOi {
  if (!isRecord(value)) {
    throw new Error(`${label}: expected an object`);
  }
  if (
    typeof value.metric_date !== "string" ||
    !ISO_DATE_PATTERN.test(value.metric_date)
  ) {
    throw new Error(`${label}.metric_date: expected an ISO date string`);
  }
  return {
    metric_date: value.metric_date,
    oi: parseFiniteNumber(value.oi, `${label}.oi`),
  };
}

/**
 * Validates the full /api/overall_daily_oi response payload.
 *
 * @param value - Parsed JSON body of unknown shape.
 * @returns Validated rows sorted ascending by metric_date.
 * @throws Error when the payload is not an array of DailyOi rows.
 */
export function parseOverallDailyOiList(value: unknown): DailyOi[] {
  return parseList(value, "overall_daily_oi", parseDailyOiRow).sort((a, b) =>
    a.metric_date.localeCompare(b.metric_date),
  );
}

/**
 * Fetches platform-wide daily open interest from the backend via the
 * dev-server API proxy.
 *
 * @param signal - Optional abort signal forwarded to fetch.
 * @returns Validated rows sorted ascending by metric_date.
 * @throws Error on non-2xx responses or schema mismatches.
 */
export async function fetchOverallDailyOi(
  signal?: AbortSignal,
): Promise<DailyOi[]> {
  const payload: unknown = await fetchJson("/api/overall_daily_oi", signal);
  return parseOverallDailyOiList(payload);
}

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
 * Validates one unknown response element into a WalletPnlBucket. Also used
 * by the token-scoped PnL bucket endpoint, which ships the identical shape.
 *
 * @param value - Raw element from the JSON payload.
 * @param label - Field path used in error messages.
 * @returns A fully validated WalletPnlBucket.
 * @throws Error when the element does not match the WalletPnlBucket schema.
 */
export function parseWalletPnlBucket(
  value: unknown,
  label: string,
): WalletPnlBucket {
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
 * Validates one unknown response element into a WalletPnlPie. Also used by
 * the token-scoped PnL pie endpoint, which ships the identical shape.
 *
 * @param value - Raw element from the JSON payload.
 * @param label - Field path used in error messages.
 * @returns A fully validated WalletPnlPie.
 * @throws Error when the element does not match the WalletPnlPie schema.
 */
export function parseWalletPnlPie(value: unknown, label: string): WalletPnlPie {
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
 * Validates the full /api/overall_wallet_pnl_ranking response payload.
 *
 * @param value - Parsed JSON body of unknown shape.
 * @returns A validated ranking with top and bottom trader rows.
 * @throws Error when the payload does not match the WalletPnlRanking schema.
 */
export function parseOverallWalletPnlRanking(value: unknown): WalletPnlRanking {
  if (!isRecord(value)) {
    throw new Error("overall_wallet_pnl_ranking: expected an object");
  }
  return {
    top: parseList(
      value.top,
      "overall_wallet_pnl_ranking.top",
      parseWalletPnlRow,
    ),
    bottom: parseList(
      value.bottom,
      "overall_wallet_pnl_ranking.bottom",
      parseWalletPnlRow,
    ),
  };
}

/**
 * Validates the full /api/overall_wallet_pnl_buckets response payload.
 *
 * @param value - Parsed JSON body of unknown shape.
 * @returns Validated PnL buckets.
 * @throws Error when the payload is not an array of WalletPnlBucket rows.
 */
export function parseOverallWalletPnlBucketList(
  value: unknown,
): WalletPnlBucket[] {
  return parseList(value, "overall_wallet_pnl_buckets", parseWalletPnlBucket);
}

/**
 * Validates the full /api/overall_wallet_pnl_pie response payload.
 *
 * @param value - Parsed JSON body of unknown shape.
 * @returns Validated pie bands.
 * @throws Error when the payload is not an array of WalletPnlPie rows.
 */
export function parseOverallWalletPnlPieList(value: unknown): WalletPnlPie[] {
  return parseList(value, "overall_wallet_pnl_pie", parseWalletPnlPie);
}
