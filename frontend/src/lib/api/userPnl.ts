import type {
  UserPnlBucket,
  UserPnlPie,
  UserPnlRanking,
  UserPnlRow,
  UserPositionPnl,
} from "../../types/api/userPnl";

/**
 * Narrows an unknown value to a plain object.
 *
 * @param value - Value to check.
 * @returns True if the value is a non-null object.
 */
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

/**
 * Validates an unknown value as a finite number.
 *
 * @param value - Raw value from the JSON payload.
 * @param label - Field path used in error messages.
 * @returns The validated number.
 * @throws Error when the value is not a finite number.
 */
function parseFiniteNumber(value: unknown, label: string): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new Error(`${label}: expected a finite number`);
  }
  return value;
}

/**
 * Validates an unknown value as an integer.
 *
 * @param value - Raw value from the JSON payload.
 * @param label - Field path used in error messages.
 * @returns The validated integer.
 * @throws Error when the value is not an integer.
 */
function parseInteger(value: unknown, label: string): number {
  const parsed = parseFiniteNumber(value, label);
  if (!Number.isInteger(parsed)) {
    throw new Error(`${label}: expected an integer`);
  }
  return parsed;
}

/**
 * Validates an unknown value as a string.
 *
 * @param value - Raw value from the JSON payload.
 * @param label - Field path used in error messages.
 * @returns The validated string.
 * @throws Error when the value is not a string.
 */
function parseString(value: unknown, label: string): string {
  if (typeof value !== "string") {
    throw new Error(`${label}: expected a string`);
  }
  return value;
}

/**
 * Validates an unknown array by applying an element parser to each item.
 *
 * @typeParam T - The validated element type.
 * @param value - Raw JSON value expected to be an array.
 * @param label - Field path used in error messages.
 * @param parseElement - Validator applied to each element, receiving a
 *   per-element label such as `rows[0]`.
 * @returns The validated elements in order.
 * @throws Error when the value is not an array or any element is invalid.
 */
function parseList<T>(
  value: unknown,
  label: string,
  parseElement: (element: unknown, label: string) => T,
): T[] {
  if (!Array.isArray(value)) {
    throw new Error(`${label}: expected an array`);
  }
  return value.map((element: unknown, index: number) =>
    parseElement(element, `${label}[${index}]`),
  );
}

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
 * Validates one unknown response element into a UserPositionPnl.
 *
 * @param value - Raw element from the JSON payload.
 * @param label - Field path used in error messages.
 * @returns A fully validated UserPositionPnl.
 * @throws Error when the element does not match the UserPositionPnl schema.
 */
function parseUserPositionPnl(value: unknown, label: string): UserPositionPnl {
  if (!isRecord(value)) {
    throw new Error(`${label}: expected an object`);
  }
  return {
    position_key: parseString(value.position_key, `${label}.position_key`),
    token_id: parseString(value.token_id, `${label}.token_id`),
    settlement_value: parseFiniteNumber(
      value.settlement_value,
      `${label}.settlement_value`,
    ),
    final_shares: parseFiniteNumber(
      value.final_shares,
      `${label}.final_shares`,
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
    pnl: parseFiniteNumber(value.pnl, `${label}.pnl`),
    pnl_post_fee: parseFiniteNumber(
      value.pnl_post_fee,
      `${label}.pnl_post_fee`,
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
 * Validates the full /api/user_positions_pnl response payload.
 *
 * @param value - Parsed JSON body of unknown shape.
 * @returns Validated per-position PnL rows.
 * @throws Error when the payload is not an array of UserPositionPnl rows.
 */
export function parseUserPositionPnlList(value: unknown): UserPositionPnl[] {
  return parseList(value, "user_positions_pnl", parseUserPositionPnl);
}

/**
 * Performs a GET request via the dev-server API proxy and returns the parsed
 * JSON body.
 *
 * @param path - Backend path starting with `/api/`.
 * @param signal - Optional abort signal forwarded to fetch.
 * @returns Parsed JSON body of unknown shape.
 * @throws Error on non-2xx responses.
 */
async function fetchJson(path: string, signal?: AbortSignal): Promise<unknown> {
  const response = await fetch(path, { signal });
  if (!response.ok) {
    throw new Error(
      `GET ${path} failed: ${response.status} ${response.statusText}`,
    );
  }
  return response.json();
}

/**
 * Performs a GET request, mapping a 404 response to null instead of an
 * error. Used for trader lookups where 404 means "no resolved positions".
 *
 * @param path - Backend path starting with `/api/`.
 * @param signal - Optional abort signal forwarded to fetch.
 * @returns Parsed JSON body of unknown shape, or null on a 404 response.
 * @throws Error on non-2xx responses other than 404.
 */
async function fetchJsonOrNull(
  path: string,
  signal?: AbortSignal,
): Promise<unknown> {
  const response = await fetch(path, { signal });
  if (response.status === 404) {
    return null;
  }
  if (!response.ok) {
    throw new Error(
      `GET ${path} failed: ${response.status} ${response.statusText}`,
    );
  }
  return response.json();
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

/**
 * Fetches the aggregate post-fee PnL of a single trader from the backend.
 *
 * @param trader - Wallet address (hex) of the trader to look up.
 * @param signal - Optional abort signal forwarded to fetch.
 * @returns The trader's aggregate PnL row, or null when the backend
 *   responds 404 (the trader has no resolved positions).
 * @throws Error on non-2xx responses other than 404, or schema mismatches.
 */
export async function fetchUserTotalPnl(
  trader: string,
  signal?: AbortSignal,
): Promise<UserPnlRow | null> {
  const payload: unknown = await fetchJsonOrNull(
    `/api/user_pnl?trader=${encodeURIComponent(trader)}`,
    signal,
  );
  if (payload === null) {
    return null;
  }
  return parseUserPnlRow(payload, "user_pnl");
}

/**
 * Fetches per-position PnL breakdowns for a single trader from the backend.
 *
 * @param trader - Wallet address (hex) of the trader to look up.
 * @param signal - Optional abort signal forwarded to fetch.
 * @returns Validated rows ordered by post-fee PnL descending, or null when
 *   the backend responds 404 (the trader has no resolved positions).
 * @throws Error on non-2xx responses other than 404, or schema mismatches.
 */
export async function fetchUserPositionsPnl(
  trader: string,
  signal?: AbortSignal,
): Promise<UserPositionPnl[] | null> {
  const payload: unknown = await fetchJsonOrNull(
    `/api/user_positions_pnl?trader=${encodeURIComponent(trader)}`,
    signal,
  );
  if (payload === null) {
    return null;
  }
  return parseUserPositionPnlList(payload);
}
