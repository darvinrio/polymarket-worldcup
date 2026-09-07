import type {
  TokenCandle,
  TokenDetail,
  TokenMarket,
} from "../../types/api/token";
import {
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
    event_market_id: parseString(
      value.event_market_id,
      `${label}.event_market_id`,
    ),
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
