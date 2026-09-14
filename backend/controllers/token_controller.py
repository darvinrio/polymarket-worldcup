"""Token page endpoints: 5m price candles, daily open interest, and market metadata."""

from datetime import date, datetime

import duckdb
from litestar import get
from litestar.exceptions import NotFoundException

from schemas import (
    TokenCandle,
    TokenDetail,
    TokenHourlyMetric,
    TokenMarket,
    TokenMarketRow,
    TokenOi,
    TokenTraderRanking,
    TokenTraderRankRow,
    WalletPnlBucket,
    WalletPnlPie,
)

TOKEN_CANDLES_QUERY = """
SELECT
    bucket_start,
    CAST(open AS DOUBLE) AS open,
    CAST(high AS DOUBLE) AS high,
    CAST(low AS DOUBLE) AS low,
    CAST(close AS DOUBLE) AS close,
    CAST(n_entries AS BIGINT) AS n_entries
FROM fct__clob_candles_5m
WHERE token_id = ?
    AND bucket_start >= COALESCE(CAST(? AS TIMESTAMP), '-infinity'::TIMESTAMP)
    AND bucket_start <= COALESCE(CAST(? AS TIMESTAMP), 'infinity'::TIMESTAMP)
ORDER BY bucket_start DESC
LIMIT ?
"""

TOKEN_HOURLY_QUERY = """
SELECT
    bucket_start,
    CAST(active_traders AS BIGINT) AS active_traders,
    CAST(new_traders AS BIGINT) AS new_traders,
    CAST(volume_shares_notional AS DOUBLE) AS volume_shares_notional,
    CAST(volume_usd AS DOUBLE) AS volume_usd
FROM fct__token__hourly_metrics
WHERE token_id = ?
    AND bucket_start >= COALESCE(CAST(? AS TIMESTAMP), '-infinity'::TIMESTAMP)
    AND bucket_start <= COALESCE(CAST(? AS TIMESTAMP), 'infinity'::TIMESTAMP)
ORDER BY bucket_start DESC
LIMIT ?
"""

TOKEN_DAILY_OI_QUERY = """
SELECT
    metric_date,
    CAST(oi AS DOUBLE) AS oi
FROM fct__token__daily_oi
WHERE token_id = ?
    AND metric_date >= COALESCE(CAST(? AS DATE), '-infinity'::DATE)
    AND metric_date <= COALESCE(CAST(? AS DATE), 'infinity'::DATE)
ORDER BY metric_date DESC
LIMIT ?
"""

TOKEN_PNL_BUCKETS_QUERY = """
SELECT
    pnl_post_fee_bucket_low,
    pnl_post_fee_bucket_high,
    trader_count,
    trader_pct,
    CAST(pnl_post_fee_sum AS DOUBLE) AS pnl_post_fee_sum
FROM fct__token__trader_pnl_buckets
WHERE token_id = ?
ORDER BY pnl_post_fee_bucket_low
"""

TOKEN_PNL_PIE_QUERY = """
SELECT
    pie_bucket,
    trader_count,
    trader_pct,
    CAST(pnl_post_fee_sum AS DOUBLE) AS pnl_post_fee_sum
FROM fct__token__trader_pnl_pie
WHERE token_id = ?
ORDER BY trader_count DESC
"""

TOKEN_TOP_TRADERS_QUERY = """
SELECT
    trader,
    CAST(pnl AS DOUBLE) AS pnl,
    CAST(pnl_post_fee AS DOUBLE) AS pnl_post_fee
FROM fct__token__trader_ranking
WHERE token_id = ?
ORDER BY pnl_post_fee DESC
LIMIT 10
"""

TOKEN_BOTTOM_TRADERS_QUERY = """
SELECT
    trader,
    CAST(pnl AS DOUBLE) AS pnl,
    CAST(pnl_post_fee AS DOUBLE) AS pnl_post_fee
FROM fct__token__trader_ranking
WHERE token_id = ?
ORDER BY pnl_post_fee ASC
LIMIT 10
"""

TOKEN_MARKET_QUERY = """
SELECT
    token_id,
    question,
    event_market_name,
    event_market_id,
    condition_id,
    tags,
    neg_risk,
    market_start_time,
    market_end_time,
    resolved_on_timestamp,
    orders_end_time,
    final_outcome,
    token_outcome,
    CAST(settlement_value AS DOUBLE) AS settlement_value
FROM stg__wc_markets
WHERE token_id = ?
"""

COMPLEMENTARY_TOKEN_QUERY = """
SELECT
    token_id,
    question,
    event_market_name,
    event_market_id,
    condition_id,
    tags,
    neg_risk,
    market_start_time,
    market_end_time,
    resolved_on_timestamp,
    orders_end_time,
    final_outcome,
    token_outcome,
    CAST(settlement_value AS DOUBLE) AS settlement_value
FROM stg__wc_markets
WHERE condition_id = ?
    AND token_id != ?
"""


def _row_to_token_market(row: TokenMarketRow) -> TokenMarket:
    """Build a TokenMarket from a stg__wc_markets row.

    Args:
        row: The 14-value row fetched from stg__wc_markets.

    Returns:
        The parsed TokenMarket.
    """
    return TokenMarket(
        token_id=row[0],
        question=row[1],
        event_market_name=row[2],
        event_market_id=row[3],
        condition_id=row[4],
        tags=row[5],
        neg_risk=row[6],
        market_start_time=row[7],
        market_end_time=row[8],
        resolved_on_timestamp=row[9],
        orders_end_time=row[10],
        final_outcome=row[11],
        token_outcome=row[12],
        settlement_value=row[13],
    )


@get("/token_id/{token_id:str}/price", sync_to_thread=False)
def get_token_price(
    db: duckdb.DuckDBPyConnection,
    token_id: str,
    start: datetime | None = None,
    end: datetime | None = None,
    limit: int = 500,
) -> list[TokenCandle]:
    """Return 5-minute OHLC candles for a token, ascending by bucket.

    Args:
        db: Read-only DuckDB connection from the app lifespan.
        token_id: Polymarket token id to fetch candles for.
        start: Optional inclusive lower bound on bucket start.
        end: Optional inclusive upper bound on bucket start.
        limit: Maximum number of candles; the most recent are kept.

    Returns:
        Up to ``limit`` candles ordered ascending by bucket start. Empty when
        the token has no price rows.
    """
    rows = db.execute(TOKEN_CANDLES_QUERY, [token_id, start, end, limit]).fetchall()
    candles = [TokenCandle(*row) for row in rows]
    candles.reverse()
    return candles


@get("/token_id/{token_id:str}/hourly_kpis", sync_to_thread=False)
def get_token_hourly_kpis(
    db: duckdb.DuckDBPyConnection,
    token_id: str,
    start: datetime | None = None,
    end: datetime | None = None,
    limit: int = 500,
) -> list[TokenHourlyMetric]:
    """Return hourly activity metrics for a token, ascending by bucket.

    Args:
        db: Read-only DuckDB connection from the app lifespan.
        token_id: Polymarket token id to fetch metrics for.
        start: Optional inclusive lower bound on bucket start.
        end: Optional inclusive upper bound on bucket start.
        limit: Maximum number of hourly rows; the most recent are kept.

    Returns:
        Up to ``limit`` hourly rows ordered ascending by bucket start. Empty
        when the token has no hourly activity.
    """
    rows = db.execute(TOKEN_HOURLY_QUERY, [token_id, start, end, limit]).fetchall()
    metrics = [TokenHourlyMetric(*row) for row in rows]
    metrics.reverse()
    return metrics


@get("/token_id/{token_id:str}/oi", sync_to_thread=False)
def get_token_oi(
    db: duckdb.DuckDBPyConnection,
    token_id: str,
    start: date | None = None,
    end: date | None = None,
    limit: int = 500,
) -> list[TokenOi]:
    """Return daily open interest for a token, ascending by date.

    Args:
        db: Read-only DuckDB connection from the app lifespan.
        token_id: Polymarket token id to fetch open interest for.
        start: Optional inclusive lower bound on metric date.
        end: Optional inclusive upper bound on metric date.
        limit: Maximum number of rows; the most recent are kept.

    Returns:
        Up to ``limit`` rows ordered ascending by metric date. Empty when
        the token has no OI events.
    """
    rows = db.execute(TOKEN_DAILY_OI_QUERY, [token_id, start, end, limit]).fetchall()
    oi = [TokenOi(*row) for row in rows]
    oi.reverse()
    return oi


@get("/token_id/{token_id:str}/trader_pnl_buckets", sync_to_thread=False)
def get_token_trader_pnl_buckets(
    db: duckdb.DuckDBPyConnection,
    token_id: str,
) -> list[WalletPnlBucket]:
    """Return signed power-of-10 post-fee PnL buckets for a token.

    Args:
        db: Read-only DuckDB connection from the app lifespan.
        token_id: Polymarket token id to fetch buckets for.

    Returns:
        One WalletPnlBucket per bucket, ordered by lower bound ascending.
    """
    rows = db.execute(TOKEN_PNL_BUCKETS_QUERY, [token_id]).fetchall()
    return [WalletPnlBucket(*row) for row in rows]


@get("/token_id/{token_id:str}/trader_pnl_pie", sync_to_thread=False)
def get_token_trader_pnl_pie(
    db: duckdb.DuckDBPyConnection,
    token_id: str,
) -> list[WalletPnlPie]:
    """Return coarse gain/loss bands for a token's trader PnL pie.

    Args:
        db: Read-only DuckDB connection from the app lifespan.
        token_id: Polymarket token id to fetch pie bands for.

    Returns:
        One WalletPnlPie per band, ordered by trader count descending.
    """
    rows = db.execute(TOKEN_PNL_PIE_QUERY, [token_id]).fetchall()
    return [WalletPnlPie(*row) for row in rows]


@get("/token_id/{token_id:str}/trader_ranking", sync_to_thread=False)
def get_token_trader_ranking(
    db: duckdb.DuckDBPyConnection,
    token_id: str,
) -> TokenTraderRanking:
    """Return the top and bottom 10 traders by post-fee PnL on a token.

    Args:
        db: Read-only DuckDB connection from the app lifespan.
        token_id: Polymarket token id to rank traders for.

    Returns:
        The 10 most profitable and 10 least profitable traders on the token.
    """

    def _rows(query: str, descending: bool) -> list[TokenTraderRankRow]:
        """Fetch and map ranking rows.

        Args:
            query: SQL that returns the TokenTraderRankRow columns in schema order.
            descending: Whether pnl_post_fee was ordered descending.

        Returns:
            Mapped trader PnL rows, most extreme first.
        """
        rows = db.execute(query, [token_id]).fetchall()
        mapped = [TokenTraderRankRow(*row) for row in rows]
        return sorted(mapped, key=lambda r: r.pnl_post_fee, reverse=descending)

    top = _rows(TOKEN_TOP_TRADERS_QUERY, descending=True)
    bottom = _rows(TOKEN_BOTTOM_TRADERS_QUERY, descending=False)
    return TokenTraderRanking(top=top, bottom=bottom)


@get("/token_id/{token_id:str}", sync_to_thread=False)
def get_token(db: duckdb.DuckDBPyConnection, token_id: str) -> TokenDetail:
    """Return a token's market metadata plus its complementary token.

    Args:
        db: Read-only DuckDB connection from the app lifespan.
        token_id: Polymarket token id to look up.

    Returns:
        The token's market row and the other token sharing its condition_id.

    Raises:
        NotFoundException: If the token is unknown or has no complementary
            token.
    """
    row = db.execute(TOKEN_MARKET_QUERY, [token_id]).fetchone()
    if row is None:
        raise NotFoundException(detail=f"token {token_id} not found")
    token = _row_to_token_market(row)
    complementary_row = db.execute(
        COMPLEMENTARY_TOKEN_QUERY, [token.condition_id, token_id]
    ).fetchone()
    if complementary_row is None:
        raise NotFoundException(detail=f"no complementary token found for {token_id}")
    return TokenDetail(
        token=token, complementary=_row_to_token_market(complementary_row)
    )
