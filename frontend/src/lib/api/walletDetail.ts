import {
  BUY_LIMIT_FILLS,
  BUY_LIMIT_FILLS_USD,
  BUY_MARKET_FILLS,
  BUY_MARKET_FILLS_USD,
  CONDITION_ID,
  CONVERT_COUNT,
  CONVERT_COUNT_USD,
  FINAL_OUTCOME,
  FINAL_SHARES,
  MERGE_COUNT,
  MERGE_COUNT_USD,
  PNL,
  PNL_POST_FEE,
  POSITION_KEY,
  QUESTION,
  SELL_LIMIT_FILLS,
  SELL_LIMIT_FILLS_USD,
  SELL_MARKET_FILLS,
  SELL_MARKET_FILLS_USD,
  SETTLEMENT_VALUE,
  SPLIT_COUNT,
  SPLIT_COUNT_USD,
  TOKEN_ID,
  TOKEN_OUTCOME,
  TRANSFER_COUNT,
  TRANSFER_COUNT_USD,
  USD_FEE,
  USD_INVESTED,
  USD_ON_RESOLUTION,
  USD_REALIZED,
  type WalletPosition,
  type WalletSummary,
} from "../../types/api/walletDetail";
import {
  fetchJsonOrNull,
  isRecord,
  parseFiniteNumber,
  parseInteger,
  parseList,
  parseString,
} from "./shared";

/**
 * Validates the bare /api/wallet/{wallet} summary response payload.
 *
 * @param value - Parsed JSON body of unknown shape.
 * @returns A validated wallet summary row.
 * @throws Error when the payload does not match the WalletSummary schema.
 */
export function parseWalletSummary(value: unknown): WalletSummary {
  const label = "wallet_summary";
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
 * Validates one unknown response element into a WalletPosition tuple.
 *
 * @param value - Raw element from the JSON payload.
 * @param label - Field path used in error messages.
 * @returns A fully validated 30-value WalletPosition tuple.
 * @throws Error when the element is not a 30-wide array of matching scalars.
 */
function parseWalletPosition(value: unknown, label: string): WalletPosition {
  if (!Array.isArray(value)) {
    throw new Error(`${label}: expected an array`);
  }
  if (value.length !== 30) {
    throw new Error(`${label}: expected a 30-value tuple`);
  }
  return [
    parseString(value[POSITION_KEY], `${label}[${POSITION_KEY}]`),
    parseString(value[TOKEN_ID], `${label}[${TOKEN_ID}]`),
    parseFiniteNumber(value[SETTLEMENT_VALUE], `${label}[${SETTLEMENT_VALUE}]`),
    parseFiniteNumber(value[FINAL_SHARES], `${label}[${FINAL_SHARES}]`),
    parseFiniteNumber(value[USD_FEE], `${label}[${USD_FEE}]`),
    parseFiniteNumber(
      value[USD_ON_RESOLUTION],
      `${label}[${USD_ON_RESOLUTION}]`,
    ),
    parseFiniteNumber(value[USD_INVESTED], `${label}[${USD_INVESTED}]`),
    parseFiniteNumber(value[USD_REALIZED], `${label}[${USD_REALIZED}]`),
    parseFiniteNumber(value[PNL], `${label}[${PNL}]`),
    parseFiniteNumber(value[PNL_POST_FEE], `${label}[${PNL_POST_FEE}]`),
    parseInteger(value[BUY_MARKET_FILLS], `${label}[${BUY_MARKET_FILLS}]`),
    parseInteger(value[SELL_MARKET_FILLS], `${label}[${SELL_MARKET_FILLS}]`),
    parseInteger(value[BUY_LIMIT_FILLS], `${label}[${BUY_LIMIT_FILLS}]`),
    parseInteger(value[SELL_LIMIT_FILLS], `${label}[${SELL_LIMIT_FILLS}]`),
    parseFiniteNumber(
      value[BUY_MARKET_FILLS_USD],
      `${label}[${BUY_MARKET_FILLS_USD}]`,
    ),
    parseFiniteNumber(
      value[SELL_MARKET_FILLS_USD],
      `${label}[${SELL_MARKET_FILLS_USD}]`,
    ),
    parseFiniteNumber(
      value[BUY_LIMIT_FILLS_USD],
      `${label}[${BUY_LIMIT_FILLS_USD}]`,
    ),
    parseFiniteNumber(
      value[SELL_LIMIT_FILLS_USD],
      `${label}[${SELL_LIMIT_FILLS_USD}]`,
    ),
    parseInteger(value[SPLIT_COUNT], `${label}[${SPLIT_COUNT}]`),
    parseInteger(value[MERGE_COUNT], `${label}[${MERGE_COUNT}]`),
    parseInteger(value[CONVERT_COUNT], `${label}[${CONVERT_COUNT}]`),
    parseInteger(value[TRANSFER_COUNT], `${label}[${TRANSFER_COUNT}]`),
    parseFiniteNumber(value[SPLIT_COUNT_USD], `${label}[${SPLIT_COUNT_USD}]`),
    parseFiniteNumber(value[MERGE_COUNT_USD], `${label}[${MERGE_COUNT_USD}]`),
    parseFiniteNumber(
      value[CONVERT_COUNT_USD],
      `${label}[${CONVERT_COUNT_USD}]`,
    ),
    parseFiniteNumber(
      value[TRANSFER_COUNT_USD],
      `${label}[${TRANSFER_COUNT_USD}]`,
    ),
    parseString(value[QUESTION], `${label}[${QUESTION}]`),
    parseString(value[CONDITION_ID], `${label}[${CONDITION_ID}]`),
    parseString(value[TOKEN_OUTCOME], `${label}[${TOKEN_OUTCOME}]`),
    parseString(value[FINAL_OUTCOME], `${label}[${FINAL_OUTCOME}]`),
  ];
}

/**
 * Validates a /api/wallet/{wallet}/positions response payload.
 *
 * @param value - Parsed JSON body of unknown shape.
 * @returns A validated list of per-position tuples.
 * @throws Error when the payload is not a list of 30-value tuples.
 */
export function parseWalletPositions(value: unknown): WalletPosition[] {
  return parseList(value, "wallet_positions", parseWalletPosition);
}

/**
 * Fetches the trader's aggregate PnL summary row from the backend.
 *
 * @param wallet - Wallet address (hex) of the trader to look up.
 * @param signal - Optional abort signal forwarded to fetch.
 * @returns The trader's aggregate row, or null when the backend responds 404
 *   (the trader has no row in `int_wallet_pnl`).
 * @throws Error on non-2xx responses other than 404, or schema mismatches.
 */
export async function fetchWalletSummary(
  wallet: string,
  signal?: AbortSignal,
): Promise<WalletSummary | null> {
  const payload: unknown = await fetchJsonOrNull(
    `/api/wallet/${encodeURIComponent(wallet)}`,
    signal,
  );
  if (payload === null) {
    return null;
  }
  return parseWalletSummary(payload);
}

/**
 * Fetches the trader's per-position tuples from the backend.
 *
 * @param wallet - Wallet address (hex) of the trader to look up.
 * @param signal - Optional abort signal forwarded to fetch.
 * @returns The trader's positions, post-fee PnL descending; an empty list
 *   when the trader is unknown or has no resolved positions.
 * @throws Error on non-2xx responses, or schema mismatches.
 */
export async function fetchWalletPositions(
  wallet: string,
  signal?: AbortSignal,
): Promise<WalletPosition[]> {
  const payload: unknown = await fetchJsonOrNull(
    `/api/wallet/${encodeURIComponent(wallet)}/positions`,
    signal,
  );
  if (payload === null) {
    return [];
  }
  return parseWalletPositions(payload);
}
