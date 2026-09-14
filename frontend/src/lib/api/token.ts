import type { TokenOi } from "../../types/api/openInterest";
import type {
  TokenCandle,
  TokenDetail,
  TokenHourlyMetric,
  TokenMarket,
  TokenTraderRanking,
  TokenTraderRankRow,
} from "../../types/api/token";
import type { WalletPnlBucket, WalletPnlPie } from "../../types/api/walletPnl";
import {
  parseDailyOiRow,
  parseWalletPnlBucket,
  parseWalletPnlPie,
} from "./overall";
import {
  fetchJson,
  fetchJsonOrNull,
  isRecord,
  parseBoolean,
  parseFiniteNumber,
  parseInteger,
  parseList,
  parseString,
} from "./shared";

/**
 * Validates one unknown response element into a `TokenCandle`.
 *
 * @param value - Raw element from the JSON payload.
 * @param label - Field path used in error messages.
 * @returns A validated 5-minute OHLC candle.
 * @throws Error when the element does not match the TokenCandle schema.
 */
export function parseTokenCandle(value: unknown, label: string): TokenCandle {
  if (!isRecord(value)) {
    throw new Error(`${label}: expected an object`);
  }
  return {
    bucket_start: parseString(value.bucket_start, `${label}.bucket_start`),
    open: parseFiniteNumber(value.open, `${label}.open`),
    high: parseFiniteNumber(value.high, `${label}.high`),
    low: parseFiniteNumber(value.low, `${label}.low`),
    close: parseFiniteNumber(value.close, `${label}.close`),
    n_entries: parseInteger(value.n_entries, `${label}.n_entries`),
  };
}

/**
 * Validates a /api/token_id/{token_id}/price response payload.
 *
 * @param value - Parsed JSON body of unknown shape.
 * @returns A validated list of candles, ascending by bucket start.
 * @throws Error when the payload is not a list of candles.
 */
export function parseTokenCandles(value: unknown): TokenCandle[] {
  return parseList(value, "token_candles", parseTokenCandle);
}

/**
 * Validates one unknown response object into a `TokenMarket`.
 *
 * @param value - Raw object from the JSON payload.
 * @param label - Field path used in error messages.
 * @returns A validated market metadata row.
 * @throws Error when the object does not match the TokenMarket schema.
 */
export function parseTokenMarket(value: unknown, label: string): TokenMarket {
  if (!isRecord(value)) {
    throw new Error(`${label}: expected an object`);
  }
  const nullableString = (key: string): string | null =>
    value[key] === null ? null : parseString(value[key], `${label}.${key}`);
  const nullableNumber = (key: string): number | null =>
    value[key] === null
      ? null
      : parseFiniteNumber(value[key], `${label}.${key}`);
  return {
    token_id: parseString(value.token_id, `${label}.token_id`),
    question: parseString(value.question, `${label}.question`),
    event_market_name: parseString(
      value.event_market_name,
      `${label}.event_market_name`,
    ),
    event_market_id: nullableString("event_market_id"),
    condition_id: parseString(value.condition_id, `${label}.condition_id`),
    tags: parseString(value.tags, `${label}.tags`),
    neg_risk: parseBoolean(value.neg_risk, `${label}.neg_risk`),
    market_start_time: nullableString("market_start_time"),
    market_end_time: nullableString("market_end_time"),
    resolved_on_timestamp: nullableString("resolved_on_timestamp"),
    orders_end_time: nullableString("orders_end_time"),
    final_outcome: nullableString("final_outcome"),
    token_outcome: nullableString("token_outcome"),
    settlement_value: nullableNumber("settlement_value"),
  };
}

/**
 * Validates a /api/token_id/{token_id} response payload.
 *
 * @param value - Parsed JSON body of unknown shape.
 * @returns A validated token detail: the token plus its complementary token.
 * @throws Error when the payload does not match the TokenDetail schema.
 */
export function parseTokenDetail(value: unknown): TokenDetail {
  const label = "token_detail";
  if (!isRecord(value)) {
    throw new Error(`${label}: expected an object`);
  }
  return {
    token: parseTokenMarket(value.token, `${label}.token`),
    complementary: parseTokenMarket(
      value.complementary,
      `${label}.complementary`,
    ),
  };
}

/**
 * Fetches a token's market metadata plus its complementary token.
 *
 * @param tokenId - Polymarket token id to look up.
 * @param signal - Optional abort signal forwarded to fetch.
 * @returns The token detail, or null when the backend responds 404 (the
 *   token is unknown or has no complementary token).
 * @throws Error on non-2xx responses other than 404, or schema mismatches.
 */
export async function fetchTokenDetail(
  tokenId: string,
  signal?: AbortSignal,
): Promise<TokenDetail | null> {
  const payload: unknown = await fetchJsonOrNull(
    `/api/token_id/${encodeURIComponent(tokenId)}`,
    signal,
  );
  if (payload === null) {
    return null;
  }
  return parseTokenDetail(payload);
}

/**
 * Fetches a token's 5-minute OHLC candles, ascending by bucket start.
 *
 * @param tokenId - Polymarket token id to fetch candles for.
 * @param signal - Optional abort signal forwarded to fetch.
 * @param limit - Maximum number of candles to request (defaults to 500).
 * @returns The candles; an empty list when the token has no price rows.
 * @throws Error on non-2xx responses, or schema mismatches.
 */
export async function fetchTokenCandles(
  tokenId: string,
  signal?: AbortSignal,
  limit: number = 500,
): Promise<TokenCandle[]> {
  const payload: unknown = await fetchJsonOrNull(
    `/api/token_id/${encodeURIComponent(tokenId)}/price?limit=${limit}`,
    signal,
  );
  if (payload === null) {
    return [];
  }
  return parseTokenCandles(payload);
}

/**
 * Validates one unknown response element into a `TokenHourlyMetric`.
 *
 * @param value - Raw element from the JSON payload.
 * @param label - Field path used in error messages.
 * @returns A validated hourly activity row.
 * @throws Error when the element does not match the TokenHourlyMetric schema.
 */
export function parseTokenHourlyMetric(
  value: unknown,
  label: string,
): TokenHourlyMetric {
  if (!isRecord(value)) {
    throw new Error(`${label}: expected an object`);
  }
  return {
    bucket_start: parseString(value.bucket_start, `${label}.bucket_start`),
    active_traders: parseInteger(
      value.active_traders,
      `${label}.active_traders`,
    ),
    new_traders: parseInteger(value.new_traders, `${label}.new_traders`),
    volume_shares_notional: parseFiniteNumber(
      value.volume_shares_notional,
      `${label}.volume_shares_notional`,
    ),
    volume_usd: parseFiniteNumber(value.volume_usd, `${label}.volume_usd`),
  };
}

/**
 * Validates a /api/token_id/{token_id}/hourly_kpis response payload.
 *
 * @param value - Parsed JSON body of unknown shape.
 * @returns A validated list of hourly rows, ascending by bucket start.
 * @throws Error when the payload is not a list of hourly metrics.
 */
export function parseTokenHourlyMetrics(value: unknown): TokenHourlyMetric[] {
  const rows = parseList(value, "token_hourly_metrics", parseTokenHourlyMetric);
  return rows.sort((a, b) => a.bucket_start.localeCompare(b.bucket_start));
}

/**
 * Fetches a token's hourly activity metrics, ascending by bucket start.
 *
 * @param tokenId - Polymarket token id to fetch hourly metrics for.
 * @param signal - Optional abort signal forwarded to fetch.
 * @param limit - Maximum number of hourly rows to request (defaults to 500).
 * @returns The hourly rows; an empty list when the token has no activity.
 * @throws Error on non-2xx responses, or schema mismatches.
 */
export async function fetchTokenHourlyMetrics(
  tokenId: string,
  signal?: AbortSignal,
  limit: number = 500,
): Promise<TokenHourlyMetric[]> {
  const payload: unknown = await fetchJson(
    `/api/token_id/${encodeURIComponent(tokenId)}/hourly_kpis?limit=${limit}`,
    signal,
  );
  return parseTokenHourlyMetrics(payload);
}

/**
 * Validates a /api/token_id/{token_id}/oi response payload.
 *
 * @param value - Parsed JSON body of unknown shape.
 * @returns A validated list of OI rows, ascending by metric date.
 * @throws Error when the payload is not a list of TokenOi rows.
 */
export function parseTokenOiList(value: unknown): TokenOi[] {
  const rows = parseList(value, "token_daily_oi", parseDailyOiRow);
  return rows.sort((a, b) => a.metric_date.localeCompare(b.metric_date));
}

/**
 * Fetches a token's daily open interest, ascending by metric date. Reuses
 * the `DailyOi` row parser — the token endpoint ships the identical shape.
 *
 * @param tokenId - Polymarket token id to fetch open interest for.
 * @param signal - Optional abort signal forwarded to fetch.
 * @param limit - Maximum number of rows to request (defaults to 500).
 * @returns The OI rows; an empty list when the token has no OI events.
 * @throws Error on non-2xx responses, or schema mismatches.
 */
export async function fetchTokenOi(
  tokenId: string,
  signal?: AbortSignal,
  limit: number = 500,
): Promise<TokenOi[]> {
  const payload: unknown = await fetchJson(
    `/api/token_id/${encodeURIComponent(tokenId)}/oi?limit=${limit}`,
    signal,
  );
  return parseTokenOiList(payload);
}

/**
 * Fetches the signed power-of-10 post-fee PnL buckets for a token's
 * traders, ordered by bucket low ascending. Reuses the `WalletPnlBucket`
 * parser — the token endpoint ships the identical shape.
 *
 * @param tokenId - Polymarket token id to fetch buckets for.
 * @param signal - Optional abort signal forwarded to fetch.
 * @returns The buckets; an empty list when the token has no positions.
 * @throws Error on non-2xx responses, or schema mismatches.
 */
export async function fetchTokenTraderPnlBuckets(
  tokenId: string,
  signal?: AbortSignal,
): Promise<WalletPnlBucket[]> {
  const payload: unknown = await fetchJson(
    `/api/token_id/${encodeURIComponent(tokenId)}/trader_pnl_buckets`,
    signal,
  );
  return parseList(payload, "token_trader_pnl_buckets", parseWalletPnlBucket);
}

/**
 * Fetches the coarse gain/loss bands for a token's trader PnL pie, ordered
 * by trader count descending. Reuses the `WalletPnlPie` parser — the token
 * endpoint ships the identical shape.
 *
 * @param tokenId - Polymarket token id to fetch pie bands for.
 * @param signal - Optional abort signal forwarded to fetch.
 * @returns The pie bands; an empty list when the token has no positions.
 * @throws Error on non-2xx responses, or schema mismatches.
 */
export async function fetchTokenTraderPnlPie(
  tokenId: string,
  signal?: AbortSignal,
): Promise<WalletPnlPie[]> {
  const payload: unknown = await fetchJson(
    `/api/token_id/${encodeURIComponent(tokenId)}/trader_pnl_pie`,
    signal,
  );
  return parseList(payload, "token_trader_pnl_pie", parseWalletPnlPie);
}

/**
 * Validates one unknown response element into a `TokenTraderRankRow`.
 *
 * @param value - Raw element from the JSON payload.
 * @param label - Field path used in error messages.
 * @returns A validated token-scoped trader PnL row.
 * @throws Error when the element does not match the TokenTraderRankRow schema.
 */
export function parseTokenTraderRankRow(
  value: unknown,
  label: string,
): TokenTraderRankRow {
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
  };
}

/**
 * Validates a /api/token_id/{token_id}/trader_ranking response payload.
 *
 * @param value - Parsed JSON body of unknown shape.
 * @returns A validated ranking with top and bottom trader rows.
 * @throws Error when the payload does not match the TokenTraderRanking schema.
 */
export function parseTokenTraderRanking(value: unknown): TokenTraderRanking {
  const label = "token_trader_ranking";
  if (!isRecord(value)) {
    throw new Error(`${label}: expected an object`);
  }
  return {
    top: parseList(value.top, `${label}.top`, parseTokenTraderRankRow),
    bottom: parseList(value.bottom, `${label}.bottom`, parseTokenTraderRankRow),
  };
}

/**
 * Fetches a token's top and bottom 10 traders by post-fee PnL.
 *
 * @param tokenId - Polymarket token id to rank traders for.
 * @param signal - Optional abort signal forwarded to fetch.
 * @returns The ranking; empty top/bottom lists when the token has no
 *   positions.
 * @throws Error on non-2xx responses, or schema mismatches.
 */
export async function fetchTokenTraderRanking(
  tokenId: string,
  signal?: AbortSignal,
): Promise<TokenTraderRanking> {
  const payload: unknown = await fetchJson(
    `/api/token_id/${encodeURIComponent(tokenId)}/trader_ranking`,
    signal,
  );
  return parseTokenTraderRanking(payload);
}
