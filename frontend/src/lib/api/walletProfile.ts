import type { WalletProfile } from "../../types/api/walletProfile";
import { fetchJsonOrNull, isRecord, parseString } from "./shared";

/**
 * Validates an unknown value as an optional string: a string passes through
 * unchanged, `null` stays `null`.
 *
 * @param value - Raw value from the JSON payload.
 * @param label - Field path used in error messages.
 * @returns The validated string, or null when the payload had null.
 * @throws Error when the value is neither a string nor null.
 */
function parseNullableString(value: unknown, label: string): string | null {
  if (value === null) {
    return null;
  }
  return parseString(value, label);
}

/**
 * Validates the /api/wallet/{wallet}/profile response payload.
 *
 * @param value - Parsed JSON body of unknown shape.
 * @returns A validated wallet profile.
 * @throws Error when the payload does not match the WalletProfile schema.
 */
export function parseWalletProfile(value: unknown): WalletProfile {
  const label = "wallet_profile";
  if (!isRecord(value)) {
    throw new Error(`${label}: expected an object`);
  }
  return {
    name: parseNullableString(value.name, `${label}.name`),
    pseudonym: parseNullableString(value.pseudonym, `${label}.pseudonym`),
  };
}

/**
 * Fetches a trader's public display names from the backend.
 *
 * Any non-2xx response (404 = no public profile, 503 = Gamma unavailable) or
 * schema mismatch resolves to null: the caller falls back to the address and
 * never shows an error for this slice.
 *
 * @param wallet - Wallet address (hex) of the trader to look up.
 * @param signal - Optional abort signal forwarded to fetch.
 * @returns The trader's public profile, or null when there is none.
 */
export async function fetchWalletProfile(
  wallet: string,
  signal?: AbortSignal,
): Promise<WalletProfile | null> {
  try {
    const payload: unknown = await fetchJsonOrNull(
      `/api/wallet/${encodeURIComponent(wallet)}/profile`,
      signal,
    );
    if (payload === null) {
      return null;
    }
    return parseWalletProfile(payload);
  } catch (error: unknown) {
    if (signal?.aborted) {
      throw error;
    }
    return null;
  }
}
