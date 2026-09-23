import type { DailyVolume } from "../../types/api/dailyVolume";
import { fetchJson, isRecord, parseFiniteNumber } from "./shared";

/** All numeric fields of a DailyVolume row, used for runtime validation. */
const NUMERIC_FIELDS: readonly (keyof Omit<DailyVolume, "metric_date">)[] = [
  "volume_notional",
  "volume_usd",
  "clob_volume_notional",
  "clob_volume_usd",
  "clob_full_order_buy_volume_notional",
  "clob_full_order_buy_volume_usd",
  "clob_full_order_sell_volume_notional",
  "clob_full_order_sell_volume_usd",
  "clob_full_order_volume_notional",
  "clob_full_order_volume_usd",
  "clob_split_buy_volume_notional",
  "clob_split_buy_volume_usd",
  "clob_merge_sell_volume_notional",
  "clob_merge_sell_volume_usd",
  "clob_extended_buy_volume_notional",
  "clob_extended_buy_volume_usd",
  "clob_extended_sell_volume_notional",
  "clob_extended_sell_volume_usd",
  "clob_extended_volume_notional",
  "clob_extended_volume_usd",
];

/** Shape a serialized `metric_date` must match, e.g. "2024-05-01". */
const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Validates and converts one unknown response element into a DailyVolume.
 *
 * @param value - Raw element from the JSON array.
 * @param index - Element position, used in error messages.
 * @returns A fully validated DailyVolume row.
 * @throws Error when the element does not match the DailyVolume schema.
 */
function parseDailyVolumeRow(value: unknown, index: number): DailyVolume {
  if (!isRecord(value)) {
    throw new Error(`overall_daily_volumes[${index}]: expected an object`);
  }
  if (
    typeof value.metric_date !== "string" ||
    !ISO_DATE_PATTERN.test(value.metric_date)
  ) {
    throw new Error(
      `overall_daily_volumes[${index}].metric_date: expected an ISO date string`,
    );
  }
  const row: DailyVolume = {
    metric_date: value.metric_date,
    volume_notional: 0,
    volume_usd: 0,
    clob_volume_notional: 0,
    clob_volume_usd: 0,
    clob_full_order_buy_volume_notional: 0,
    clob_full_order_buy_volume_usd: 0,
    clob_full_order_sell_volume_notional: 0,
    clob_full_order_sell_volume_usd: 0,
    clob_full_order_volume_notional: 0,
    clob_full_order_volume_usd: 0,
    clob_split_buy_volume_notional: 0,
    clob_split_buy_volume_usd: 0,
    clob_merge_sell_volume_notional: 0,
    clob_merge_sell_volume_usd: 0,
    clob_extended_buy_volume_notional: 0,
    clob_extended_buy_volume_usd: 0,
    clob_extended_sell_volume_notional: 0,
    clob_extended_sell_volume_usd: 0,
    clob_extended_volume_notional: 0,
    clob_extended_volume_usd: 0,
  };
  for (const field of NUMERIC_FIELDS) {
    row[field] = parseFiniteNumber(
      value[field],
      `overall_daily_volumes[${index}].${String(field)}`,
    );
  }
  return row;
}

/**
 * Validates the full /api/overall_daily_volumes response payload.
 *
 * @param value - Parsed JSON body of unknown shape.
 * @returns Validated rows sorted ascending by metric_date.
 * @throws Error when the payload is not an array of DailyVolume rows.
 */
export function parseOverallDailyVolumeList(value: unknown): DailyVolume[] {
  if (!Array.isArray(value)) {
    throw new Error("overall_daily_volumes: expected an array response");
  }
  return value
    .map((row, index) => parseDailyVolumeRow(row, index))
    .sort((a, b) => a.metric_date.localeCompare(b.metric_date));
}

/**
 * Fetches daily volume rows from the backend via the dev-server API proxy.
 *
 * @param signal - Optional abort signal forwarded to fetch.
 * @returns Validated rows sorted ascending by metric_date.
 * @throws Error on non-2xx responses or schema mismatches.
 */
export async function fetchOverallDailyVolumes(
  signal?: AbortSignal,
): Promise<DailyVolume[]> {
  const payload: unknown = await fetchJson(
    "/api/overall_daily_volumes",
    signal,
  );
  return parseOverallDailyVolumeList(payload);
}
