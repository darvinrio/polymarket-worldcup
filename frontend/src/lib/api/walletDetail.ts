import type {
  WalletDetailPayload,
  WalletPosition,
  WalletSummary,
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
 * Validates one unknown response element into a WalletSummary.
 *
 * @param value - Raw element from the JSON payload.
 * @param label - Field path used in error messages.
 * @returns A fully validated WalletSummary.
 * @throws Error when the element does not match the WalletSummary schema.
 */
function parseWalletSummary(value: unknown, label: string): WalletSummary {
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
 * Validates one unknown response element into a WalletPosition tuple.
 *
 * @param value - Raw element from the JSON payload.
 * @param label - Field path used in error messages.
 * @returns A fully validated 14-value WalletPosition tuple.
 * @throws Error when the element is not a 14-wide array of matching scalars.
 */
function parseWalletPosition(value: unknown, label: string): WalletPosition {
  if (!Array.isArray(value)) {
    throw new Error(`${label}: expected an array`);
  }
  if (value.length !== 14) {
    throw new Error(`${label}: expected a 14-value tuple`);
  }
  return [
    parseString(value[0], `${label}[0]`),
    parseString(value[1], `${label}[1]`),
    parseFiniteNumber(value[2], `${label}[2]`),
    parseFiniteNumber(value[3], `${label}[3]`),
    parseFiniteNumber(value[4], `${label}[4]`),
    parseFiniteNumber(value[5], `${label}[5]`),
    parseFiniteNumber(value[6], `${label}[6]`),
    parseFiniteNumber(value[7], `${label}[7]`),
    parseFiniteNumber(value[8], `${label}[8]`),
    parseFiniteNumber(value[9], `${label}[9]`),
    parseString(value[10], `${label}[10]`),
    parseString(value[11], `${label}[11]`),
    parseString(value[12], `${label}[12]`),
    parseString(value[13], `${label}[13]`),
  ];
}

/**
 * Validates the full /api/wallet/{wallet} response payload.
 *
 * @param value - Parsed JSON body of unknown shape.
 * @returns A validated wallet detail with aggregate and position rows.
 * @throws Error when the payload does not match the WalletDetail schema.
 */
export function parseWalletDetail(value: unknown): WalletDetailPayload {
  if (!isRecord(value)) {
    throw new Error("wallet_detail: expected an object");
  }
  return {
    user: parseWalletSummary(value.user, "wallet_detail.user"),
    positions: parseList(
      value.positions,
      "wallet_detail.positions",
      parseWalletPosition,
    ),
  };
}

/**
 * Fetches the combined wallet detail (aggregate PnL row plus per-position
 * tuples) for a single trader from the backend.
 *
 * @param wallet - Wallet address (hex) of the trader to look up.
 * @param signal - Optional abort signal forwarded to fetch.
 * @returns The trader's aggregate row and positions, or null when the backend
 *   responds 404 (the trader has no resolved positions).
 * @throws Error on non-2xx responses other than 404, or schema mismatches.
 */
export async function fetchWalletDetail(
  wallet: string,
  signal?: AbortSignal,
): Promise<WalletDetailPayload | null> {
  const payload: unknown = await fetchJsonOrNull(
    `/api/wallet/${encodeURIComponent(wallet)}`,
    signal,
  );
  if (payload === null) {
    return null;
  }
  return parseWalletDetail(payload);
}
