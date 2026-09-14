/**
 * Types mirroring the backend open-interest msgspec schemas
 * (see `backend/schemas.py` and the OI endpoints in
 * `backend/controllers/overall_controller.py` and
 * `backend/controllers/token_controller.py`).
 */

/** One row of platform-wide daily open interest, in shares. */
export interface DailyOi {
  /** Metric date as an ISO string, e.g. "2024-05-01". */
  metric_date: string;
  /** Cumulative open interest in shares at the end of the day. */
  oi: number;
}

/** One day of open interest for a single token, in shares. */
export interface TokenOi {
  /** Metric date as an ISO string, e.g. "2024-05-01". */
  metric_date: string;
  /** Cumulative open interest in shares at the end of the day. */
  oi: number;
}
