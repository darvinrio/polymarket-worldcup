"""Overall domain endpoints: daily KPI metrics, open interest, and wallet PnL distributions."""

from datetime import date

import duckdb
from litestar import get

from schemas import (
    DailyKpi,
    DailyOi,
    WalletPnlBucket,
    WalletPnlPie,
    WalletPnlRanking,
    WalletPnlRow,
)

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

OVERALL_DAILY_OI_QUERY = """
SELECT
    metric_date,
    CAST(oi AS DOUBLE) AS oi
FROM fct__daily_oi
WHERE metric_date >= COALESCE(CAST(? AS DATE), '-infinity'::DATE)
    AND metric_date <= COALESCE(CAST(? AS DATE), 'infinity'::DATE)
ORDER BY metric_date DESC
LIMIT ?
"""

TOP_PNL_QUERY = """
SELECT
    trader,
    CAST(pnl AS DOUBLE) AS pnl,
    CAST(pnl_post_fee AS DOUBLE) AS pnl_post_fee,
    position_count,
    CAST(usd_fee AS DOUBLE) AS usd_fee,
    CAST(usd_on_resolution AS DOUBLE) AS usd_on_resolution,
    CAST(usd_invested AS DOUBLE) AS usd_invested,
    CAST(usd_realized AS DOUBLE) AS usd_realized,
    CAST(buy_market_fills AS BIGINT) AS buy_market_fills,
    CAST(sell_market_fills AS BIGINT) AS sell_market_fills,
    CAST(buy_limit_fills AS BIGINT) AS buy_limit_fills,
    CAST(sell_limit_fills AS BIGINT) AS sell_limit_fills,
    COALESCE(CAST(buy_market_fills_usd AS DOUBLE), 0.0) AS buy_market_fills_usd,
    COALESCE(CAST(sell_market_fills_usd AS DOUBLE), 0.0) AS sell_market_fills_usd,
    COALESCE(CAST(buy_limit_fills_usd AS DOUBLE), 0.0) AS buy_limit_fills_usd,
    COALESCE(CAST(sell_limit_fills_usd AS DOUBLE), 0.0) AS sell_limit_fills_usd,
    CAST(split_count AS BIGINT) AS split_count,
    CAST(merge_count AS BIGINT) AS merge_count,
    CAST(convert_count AS BIGINT) AS convert_count,
    CAST(transfer_count AS BIGINT) AS transfer_count,
    COALESCE(CAST(split_count_usd AS DOUBLE), 0.0) AS split_count_usd,
    COALESCE(CAST(merge_count_usd AS DOUBLE), 0.0) AS merge_count_usd,
    COALESCE(CAST(convert_count_usd AS DOUBLE), 0.0) AS convert_count_usd,
    COALESCE(CAST(transfer_count_usd AS DOUBLE), 0.0) AS transfer_count_usd
FROM int__wallet__summary
ORDER BY pnl_post_fee DESC
LIMIT 10
"""

BOTTOM_PNL_QUERY = """
SELECT
    trader,
    CAST(pnl AS DOUBLE) AS pnl,
    CAST(pnl_post_fee AS DOUBLE) AS pnl_post_fee,
    position_count,
    CAST(usd_fee AS DOUBLE) AS usd_fee,
    CAST(usd_on_resolution AS DOUBLE) AS usd_on_resolution,
    CAST(usd_invested AS DOUBLE) AS usd_invested,
    CAST(usd_realized AS DOUBLE) AS usd_realized,
    CAST(buy_market_fills AS BIGINT) AS buy_market_fills,
    CAST(sell_market_fills AS BIGINT) AS sell_market_fills,
    CAST(buy_limit_fills AS BIGINT) AS buy_limit_fills,
    CAST(sell_limit_fills AS BIGINT) AS sell_limit_fills,
    COALESCE(CAST(buy_market_fills_usd AS DOUBLE), 0.0) AS buy_market_fills_usd,
    COALESCE(CAST(sell_market_fills_usd AS DOUBLE), 0.0) AS sell_market_fills_usd,
    COALESCE(CAST(buy_limit_fills_usd AS DOUBLE), 0.0) AS buy_limit_fills_usd,
    COALESCE(CAST(sell_limit_fills_usd AS DOUBLE), 0.0) AS sell_limit_fills_usd,
    CAST(split_count AS BIGINT) AS split_count,
    CAST(merge_count AS BIGINT) AS merge_count,
    CAST(convert_count AS BIGINT) AS convert_count,
    CAST(transfer_count AS BIGINT) AS transfer_count,
    COALESCE(CAST(split_count_usd AS DOUBLE), 0.0) AS split_count_usd,
    COALESCE(CAST(merge_count_usd AS DOUBLE), 0.0) AS merge_count_usd,
    COALESCE(CAST(convert_count_usd AS DOUBLE), 0.0) AS convert_count_usd,
    COALESCE(CAST(transfer_count_usd AS DOUBLE), 0.0) AS transfer_count_usd
FROM int__wallet__summary
ORDER BY pnl_post_fee ASC
LIMIT 10
"""

PNL_BUCKETS_QUERY = """
SELECT
    pnl_post_fee_bucket_low,
    pnl_post_fee_bucket_high,
    trader_count,
    trader_pct,
    CAST(pnl_post_fee_sum AS DOUBLE) AS pnl_post_fee_sum
FROM fct__overall__wallet_pnl_buckets
ORDER BY pnl_post_fee_bucket_low
"""

PIE_BUCKETS_QUERY = """
SELECT
    pie_bucket,
    trader_count,
    trader_pct,
    CAST(pnl_post_fee_sum AS DOUBLE) AS pnl_post_fee_sum
FROM fct__overall__wallet_pnl_pie
ORDER BY trader_count DESC
"""


@get("/overall_daily_kpi", sync_to_thread=False)
def get_overall_daily_kpi(db: duckdb.DuckDBPyConnection) -> list[DailyKpi]:
    """Return daily aggregated platform metrics.

    Args:
        db: Read-only DuckDB connection from the app lifespan.

    Returns:
        One DailyKpi row per metric date, ordered by date.
    """
    rows = db.execute(DAILY_KPI_QUERY).fetchall()
    return [DailyKpi(*row) for row in rows]


@get("/overall_daily_oi", sync_to_thread=False)
def get_overall_daily_oi(
    db: duckdb.DuckDBPyConnection,
    start: date | None = None,
    end: date | None = None,
    limit: int = 500,
) -> list[DailyOi]:
    """Return platform-wide daily open interest, ascending by date.

    Args:
        db: Read-only DuckDB connection from the app lifespan.
        start: Optional inclusive lower bound on metric date.
        end: Optional inclusive upper bound on metric date.
        limit: Maximum number of rows; the most recent are kept.

    Returns:
        Up to ``limit`` rows ordered ascending by metric date.
    """
    rows = db.execute(OVERALL_DAILY_OI_QUERY, [start, end, limit]).fetchall()
    oi = [DailyOi(*row) for row in rows]
    oi.reverse()
    return oi


@get("/overall_wallet_pnl_ranking", sync_to_thread=False)
def get_overall_wallet_pnl_ranking(db: duckdb.DuckDBPyConnection) -> WalletPnlRanking:
    """Return the top and bottom 10 traders by aggregate post-fee PnL.

    Args:
        db: Read-only DuckDB connection from the app lifespan.

    Returns:
        The 10 most profitable and 10 least profitable traders.
    """

    def _rows(query: str, descending: bool) -> list[WalletPnlRow]:
        """Fetch and map ranking rows.

        Args:
            query: SQL that returns the WalletPnlRow columns in schema order.
            descending: Whether pnl_post_fee was ordered descending.

        Returns:
            Mapped trader PnL rows, most extreme first.
        """
        rows = db.execute(query).fetchall()
        mapped = [WalletPnlRow(*row) for row in rows]
        return sorted(mapped, key=lambda r: r.pnl_post_fee, reverse=descending)

    top = _rows(TOP_PNL_QUERY, descending=True)
    bottom = _rows(BOTTOM_PNL_QUERY, descending=False)
    return WalletPnlRanking(top=top, bottom=bottom)


@get("/overall_wallet_pnl_buckets", sync_to_thread=False)
def get_overall_wallet_pnl_buckets(
    db: duckdb.DuckDBPyConnection,
) -> list[WalletPnlBucket]:
    """Return signed power-of-10 PnL buckets.

    Args:
        db: Read-only DuckDB connection from the app lifespan.

    Returns:
        One WalletPnlBucket per bucket, ordered by lower bound ascending.
    """
    rows = db.execute(PNL_BUCKETS_QUERY).fetchall()
    return [WalletPnlBucket(*row) for row in rows]


@get("/overall_wallet_pnl_pie", sync_to_thread=False)
def get_overall_wallet_pnl_pie(db: duckdb.DuckDBPyConnection) -> list[WalletPnlPie]:
    """Return coarse gain/loss bands for the PnL pie chart.

    Args:
        db: Read-only DuckDB connection from the app lifespan.

    Returns:
        One WalletPnlPie per band, ordered by trader count descending.
    """
    rows = db.execute(PIE_BUCKETS_QUERY).fetchall()
    return [WalletPnlPie(*row) for row in rows]
