import type { DailyKpi } from "../../types/api/dailyKpi";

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
 * Narrows an unknown value to a plain object.
 *
 * @param value - Value to check.
 * @returns True if the value is a non-null object.
 */
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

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
    throw new Error(`daily_kpi[${index}]: expected an object`);
  }
  if (
    typeof value.metric_date !== "string" ||
    !ISO_DATE_PATTERN.test(value.metric_date)
  ) {
    throw new Error(
      `daily_kpi[${index}].metric_date: expected an ISO date string`,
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
    const raw = value[field];
    if (typeof raw !== "number" || !Number.isFinite(raw)) {
      throw new Error(
        `daily_kpi[${index}].${String(field)}: expected a finite number`,
      );
    }
    row[field] = raw;
  }
  return row;
}

/**
 * Validates the full /api/daily_kpi response payload.
 *
 * @param value - Parsed JSON body of unknown shape.
 * @returns Validated rows sorted ascending by metric_date.
 * @throws Error when the payload is not an array of DailyKpi rows.
 */
export function parseDailyKpiList(value: unknown): DailyKpi[] {
  if (!Array.isArray(value)) {
    throw new Error("daily_kpi: expected an array response");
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
export async function fetchDailyKpi(signal?: AbortSignal): Promise<DailyKpi[]> {
  const response = await fetch("/api/daily_kpi", { signal });
  if (!response.ok) {
    throw new Error(
      `GET /api/daily_kpi failed: ${response.status} ${response.statusText}`,
    );
  }
  const payload: unknown = await response.json();
  return parseDailyKpiList(payload);
}
