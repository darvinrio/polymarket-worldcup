"""Wallet PnL endpoints: top/bottom traders and PnL distribution charts."""

import math

import duckdb
from litestar import get

from schemas import (
    WalletPnlBucket,
    WalletPnlPie,
    WalletPnlRanking,
    WalletPnlRow,
)

TOP_PNL_QUERY = """
SELECT
    trader,
    CAST(pnl AS DOUBLE) AS pnl,
    CAST(pnl_post_fee AS DOUBLE) AS pnl_post_fee,
    position_count
FROM int_wallet_pnl
ORDER BY pnl_post_fee DESC
LIMIT 10
"""

BOTTOM_PNL_QUERY = """
SELECT
    trader,
    CAST(pnl AS DOUBLE) AS pnl,
    CAST(pnl_post_fee AS DOUBLE) AS pnl_post_fee,
    position_count
FROM int_wallet_pnl
ORDER BY pnl_post_fee ASC
LIMIT 10
"""

PNL_BUCKETS_QUERY = """
SELECT
    CAST(pnl_post_fee_sign AS DOUBLE) AS pnl_post_fee_sign,
    pnl_post_fee_signed_log10,
    pnl_post_fee_bucket_low,
    pnl_post_fee_bucket_high,
    trader_count,
    ROUND(100.0 * trader_count / SUM(trader_count) OVER (), 1) AS trader_pct,
    CAST(pnl_post_fee_sum AS DOUBLE) AS pnl_post_fee_sum
FROM fct_wallet_pnl_buckets
ORDER BY pnl_post_fee_bucket_low
"""

PIE_BUCKETS_QUERY = """
SELECT
    pie_bucket,
    trader_count,
    ROUND(100.0 * trader_count / SUM(trader_count) OVER (), 1) AS trader_pct,
    CAST(pnl_post_fee_sum AS DOUBLE) AS pnl_post_fee_sum
FROM fct_wallet_pnl_pie
ORDER BY trader_count DESC
"""


def _millify(n: float) -> str:
    """Format a number with k/M/B/T suffixes, mirroring the analytics util.

    Args:
        n: The number to format.

    Returns:
        The number rendered with an SI-style suffix, e.g. "-1k".
    """
    if n == 0:
        return "0"

    millnames = ["", "k", "M", "B", "T"]
    millidx = max(0, min(len(millnames) - 1, math.floor(math.log10(abs(n)) / 3)))
    result = n / 10 ** (3 * millidx)
    return f"{result:.2f}".rstrip("0").rstrip(".") + millnames[millidx]


def _format_range(low: float, high: float) -> str:
    """Build a currency-prefixed range label for a PnL bucket.

    Args:
        low: Inclusive lower bound of the bucket in USD.
        high: Exclusive upper bound of the bucket in USD.

    Returns:
        A label like "$-1k to $-100".
    """
    return f"${_millify(low)} to ${_millify(high)}"


@get("/wallet_pnl_ranking", sync_to_thread=False)
def get_wallet_pnl_ranking(db: duckdb.DuckDBPyConnection) -> WalletPnlRanking:
    """Return the top and bottom 10 traders by aggregate post-fee PnL.

    Args:
        db: Read-only DuckDB connection from the app lifespan.

    Returns:
        The 10 most profitable and 10 least profitable traders.
    """

    def _rows(query: str, descending: bool) -> list[WalletPnlRow]:
        """Fetch and map ranking rows.

        Args:
            query: SQL that returns trader/pnl/pnl_post_fee/position_count.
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


@get("/wallet_pnl_buckets", sync_to_thread=False)
def get_wallet_pnl_buckets(db: duckdb.DuckDBPyConnection) -> list[WalletPnlBucket]:
    """Return signed power-of-10 PnL buckets with formatted range labels.

    Args:
        db: Read-only DuckDB connection from the app lifespan.

    Returns:
        One WalletPnlBucket per bucket, ordered by lower bound ascending.
    """
    rows = db.execute(PNL_BUCKETS_QUERY).fetchall()
    return [
        WalletPnlBucket(
            pnl_post_fee_sign=row[0],
            pnl_post_fee_signed_log10=row[1],
            pnl_post_fee_bucket_low=row[2],
            pnl_post_fee_bucket_high=row[3],
            bucket_range=_format_range(row[2], row[3]),
            trader_count=row[4],
            trader_pct=row[5],
            pnl_post_fee_sum=row[6],
        )
        for row in rows
    ]


@get("/wallet_pnl_pie", sync_to_thread=False)
def get_wallet_pnl_pie(db: duckdb.DuckDBPyConnection) -> list[WalletPnlPie]:
    """Return coarse gain/loss bands for the PnL pie chart.

    Args:
        db: Read-only DuckDB connection from the app lifespan.

    Returns:
        One WalletPnlPie per band, ordered by trader count descending.
    """
    rows = db.execute(PIE_BUCKETS_QUERY).fetchall()
    return [WalletPnlPie(*row) for row in rows]
