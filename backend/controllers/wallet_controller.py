"""Wallet page endpoint: aggregate and per-position PnL for a single trader."""

import duckdb
from litestar import get
from litestar.exceptions import NotFoundException

from schemas import (
    WalletDetail,
    WalletPnlRow,
    WalletPositionBucket,
    WalletPositionPie,
)

WALLET_USER_QUERY = """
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
FROM int_wallet_pnl
WHERE trader = ?
"""

WALLET_POSITIONS_PNL_QUERY = """
SELECT
    position_key,
    token_id,
    CAST(settlement_value AS DOUBLE) AS settlement_value,
    CAST(final_shares AS DOUBLE) AS final_shares,
    CAST(usd_fee AS DOUBLE) AS usd_fee,
    CAST(usd_on_resolution AS DOUBLE) AS usd_on_resolution,
    CAST(usd_invested AS DOUBLE) AS usd_invested,
    CAST(usd_realized AS DOUBLE) AS usd_realized,
    CAST(pnl AS DOUBLE) AS pnl,
    CAST(pnl_post_fee AS DOUBLE) AS pnl_post_fee,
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
    COALESCE(CAST(transfer_count_usd AS DOUBLE), 0.0) AS transfer_count_usd,
    question,
    condition_id,
    token_outcome,
    final_outcome
FROM int_positions_pnl_enriched
WHERE trader = ?
ORDER BY pnl_post_fee DESC
"""

WALLET_POSITION_BUCKETS_QUERY = """
SELECT
    pnl_post_fee_bucket_low,
    pnl_post_fee_bucket_high,
    position_count,
    position_pct,
    CAST(pnl_post_fee_sum AS DOUBLE) AS pnl_post_fee_sum
FROM fct_wallet_position_buckets
WHERE trader = ?
ORDER BY pnl_post_fee_bucket_low
"""

WALLET_POSITION_PIE_QUERY = """
SELECT
    pie_bucket,
    position_count,
    position_pct,
    CAST(pnl_post_fee_sum AS DOUBLE) AS pnl_post_fee_sum
FROM fct_wallet_position_pie
WHERE trader = ?
ORDER BY position_count DESC
"""


@get("/wallet/{wallet:str}", sync_to_thread=False)
def get_wallet_detail(db: duckdb.DuckDBPyConnection, wallet: str) -> WalletDetail:
    """Return the aggregate PnL and per-position breakdowns for a trader.

    Args:
        db: Read-only DuckDB connection from the app lifespan.
        wallet: Wallet address (hex) of the trader to look up.

    Returns:
        The trader's aggregate PnL plus one 30-value tuple per position.
        Fill-type USD sums (e.g. ``buy_market_fills_usd``) default to 0 when
        the position had no fills of that category.

    Raises:
        NotFoundException: If the trader has no resolved positions.
    """
    user = db.execute(WALLET_USER_QUERY, [wallet.lower()]).fetchone()
    if user is None:
        raise NotFoundException(detail=f"no PnL found for trader {wallet}")
    rows = db.execute(WALLET_POSITIONS_PNL_QUERY, [wallet.lower()]).fetchall()
    positions = [
        (
            row[0],  # position_key
            row[1],  # token_id
            float(row[2]),  # settlement_value
            float(row[3]),  # final_shares
            float(row[4]),  # usd_fee
            float(row[5]),  # usd_on_resolution
            float(row[6]),  # usd_invested
            float(row[7]),  # usd_realized
            float(row[8]),  # pnl
            float(row[9]),  # pnl_post_fee
            int(row[10]),  # buy_market_fills
            int(row[11]),  # sell_market_fills
            int(row[12]),  # buy_limit_fills
            int(row[13]),  # sell_limit_fills
            float(row[14]),  # buy_market_fills_usd
            float(row[15]),  # sell_market_fills_usd
            float(row[16]),  # buy_limit_fills_usd
            float(row[17]),  # sell_limit_fills_usd
            int(row[18]),  # split_count
            int(row[19]),  # merge_count
            int(row[20]),  # convert_count
            int(row[21]),  # transfer_count
            float(row[22]),  # split_count_usd
            float(row[23]),  # merge_count_usd
            float(row[24]),  # convert_count_usd
            float(row[25]),  # transfer_count_usd
            row[26],  # question
            row[27],  # condition_id
            row[28],  # token_outcome
            row[29],  # final_outcome
        )
        for row in rows
    ]
    return WalletDetail(user=WalletPnlRow(*user), positions=positions)


@get("/wallet/{wallet:str}/position_buckets", sync_to_thread=False)
def get_wallet_position_buckets(
    db: duckdb.DuckDBPyConnection, wallet: str
) -> list[WalletPositionBucket]:
    """Return one trader's per-position signed power-of-10 PnL buckets.

    Args:
        db: Read-only DuckDB connection from the app lifespan.
        wallet: Wallet address (hex) of the trader to look up.

    Returns:
        One WalletPositionBucket per bucket, ordered by lower bound ascending.
        Empty when the trader has no resolved positions.
    """
    rows = db.execute(WALLET_POSITION_BUCKETS_QUERY, [wallet.lower()]).fetchall()
    return [WalletPositionBucket(*row) for row in rows]


@get("/wallet/{wallet:str}/position_pie", sync_to_thread=False)
def get_wallet_position_pie(
    db: duckdb.DuckDBPyConnection, wallet: str
) -> list[WalletPositionPie]:
    """Return one trader's per-position coarse gain/loss bands.

    Args:
        db: Read-only DuckDB connection from the app lifespan.
        wallet: Wallet address (hex) of the trader to look up.

    Returns:
        One WalletPositionPie per band, ordered by position count descending.
        Empty when the trader has no resolved positions.
    """
    rows = db.execute(WALLET_POSITION_PIE_QUERY, [wallet.lower()]).fetchall()
    return [WalletPositionPie(*row) for row in rows]
