"""Daily KPI endpoint."""

import duckdb
from litestar import get

from schemas import DailyKpi

DAILY_KPI_QUERY = """
SELECT
    metric_date,
    dau,
    new_users,
    returning_users,
    total_users,
    CAST(volume_shares_notional AS DOUBLE) AS volume_shares_notional,
    CAST(volume_usd AS DOUBLE) AS volume_usd,
    clob_dau,
    clob_new_users,
    clob_returning_users,
    clob_total_users,
    CAST(clob_volume_shares_notional AS DOUBLE) AS clob_volume_shares_notional,
    CAST(clob_volume_usd AS DOUBLE) AS clob_volume_usd
FROM fct__daily_activity_metrics
ORDER BY metric_date
"""


@get("/daily_kpi", sync_to_thread=False)
def get_daily_kpi(db: duckdb.DuckDBPyConnection) -> list[DailyKpi]:
    """Return daily aggregated platform metrics.

    Args:
        db: Read-only DuckDB connection from the app lifespan.

    Returns:
        One DailyKpi row per metric date, ordered by date.
    """
    rows = db.execute(DAILY_KPI_QUERY).fetchall()
    return [DailyKpi(*row) for row in rows]
