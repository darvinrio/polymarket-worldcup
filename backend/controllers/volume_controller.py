"""Volume domain endpoint: daily trade volumes scoped by CLOB flow type."""

import duckdb
from litestar import get

from schemas import DailyVolume

DAILY_VOLUMES_QUERY = """
SELECT
    metric_date,
    CAST(volume_notional AS DOUBLE) AS volume_notional,
    CAST(volume_usd AS DOUBLE) AS volume_usd,
    CAST(clob_volume_notional AS DOUBLE) AS clob_volume_notional,
    CAST(clob_volume_usd AS DOUBLE) AS clob_volume_usd,
    CAST(clob_full_order_buy_volume_notional AS DOUBLE)
        AS clob_full_order_buy_volume_notional,
    CAST(clob_full_order_buy_volume_usd AS DOUBLE)
        AS clob_full_order_buy_volume_usd,
    CAST(clob_full_order_sell_volume_notional AS DOUBLE)
        AS clob_full_order_sell_volume_notional,
    CAST(clob_full_order_sell_volume_usd AS DOUBLE)
        AS clob_full_order_sell_volume_usd,
    CAST(clob_full_order_volume_notional AS DOUBLE)
        AS clob_full_order_volume_notional,
    CAST(clob_full_order_volume_usd AS DOUBLE) AS clob_full_order_volume_usd,
    CAST(clob_split_buy_volume_notional AS DOUBLE)
        AS clob_split_buy_volume_notional,
    CAST(clob_split_buy_volume_usd AS DOUBLE) AS clob_split_buy_volume_usd,
    CAST(clob_merge_sell_volume_notional AS DOUBLE)
        AS clob_merge_sell_volume_notional,
    CAST(clob_merge_sell_volume_usd AS DOUBLE) AS clob_merge_sell_volume_usd,
    CAST(clob_extended_buy_volume_notional AS DOUBLE)
        AS clob_extended_buy_volume_notional,
    CAST(clob_extended_buy_volume_usd AS DOUBLE)
        AS clob_extended_buy_volume_usd,
    CAST(clob_extended_sell_volume_notional AS DOUBLE)
        AS clob_extended_sell_volume_notional,
    CAST(clob_extended_sell_volume_usd AS DOUBLE)
        AS clob_extended_sell_volume_usd,
    CAST(clob_extended_volume_notional AS DOUBLE)
        AS clob_extended_volume_notional,
    CAST(clob_extended_volume_usd AS DOUBLE) AS clob_extended_volume_usd
FROM fct__daily_volumes
ORDER BY metric_date
"""


@get("/overall_daily_volumes", sync_to_thread=False)
def get_overall_daily_volumes(db: duckdb.DuckDBPyConnection) -> list[DailyVolume]:
    """Return daily trade volumes scoped by CLOB flow type.

    Args:
        db: Read-only DuckDB connection from the app lifespan.

    Returns:
        One DailyVolume row per metric date, ordered by date.
    """
    rows = db.execute(DAILY_VOLUMES_QUERY).fetchall()
    return [DailyVolume(*row) for row in rows]
