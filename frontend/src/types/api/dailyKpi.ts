/**
 * Types mirroring the backend `DailyKpi` msgspec schema
 * (see `backend/schemas.py` and `backend/controllers/daily_kpi_controller.py`).
 */

/** One row of daily aggregated platform metrics. */
export interface DailyKpi {
  /** Metric date as an ISO string, e.g. "2024-05-01". */
  metric_date: string;
  /** Distinct traders that day, all venues. */
  dau: number;
  /** First-time traders that day, all venues. */
  new_users: number;
  /** DAU minus new users, all venues. */
  returning_users: number;
  /** Cumulative distinct users, all venues. */
  total_users: number;
  /** Daily traded volume in shares notional, all venues. */
  volume_shares_notional: number;
  /** Daily traded volume in USD, all venues. */
  volume_usd: number;
  /** Distinct traders that day, CLOB only. */
  clob_dau: number;
  /** First-time traders that day, CLOB only. */
  clob_new_users: number;
  /** DAU minus new users, CLOB only. */
  clob_returning_users: number;
  /** Cumulative distinct users, CLOB only. */
  clob_total_users: number;
  /** Daily traded volume in shares notional, CLOB only. */
  clob_volume_shares_notional: number;
  /** Daily traded volume in USD, CLOB only. */
  clob_volume_usd: number;
}

/** Which market subset a chart section refers to. */
export type MarketScope = "all" | "clob";
