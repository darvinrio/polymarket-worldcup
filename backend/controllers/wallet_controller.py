"""Wallet page endpoints: profile, summary and per-position PnL for a trader."""

import re

import duckdb
from litestar import get
from litestar.exceptions import (
    ClientException,
    NotFoundException,
    ServiceUnavailableException,
)

from schemas import (
    WalletPnlRow,
    WalletPositionBucket,
    WalletPositionPie,
    WalletPositionRow,
    WalletProfile,
)
from services.polymarket_profile import (
    ProfileNotFoundError,
    ProfileUnavailableError,
    fetch_wallet_profile,
)

WALLET_ADDRESS_PATTERN = re.compile(r"^0x[a-fA-F0-9]{40}$")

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
FROM int__wallet__summary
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
FROM fct__wallet__positions_enriched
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
FROM fct__wallet__position_pnl_buckets
WHERE trader = ?
ORDER BY pnl_post_fee_bucket_low
"""

WALLET_POSITION_PIE_QUERY = """
SELECT
    pie_bucket,
    position_count,
    position_pct,
    CAST(pnl_post_fee_sum AS DOUBLE) AS pnl_post_fee_sum
FROM fct__wallet__position_pnl_pie
WHERE trader = ?
ORDER BY position_count DESC
"""


@get("/wallet/{wallet:str}/profile")
async def get_wallet_profile(wallet: str) -> WalletProfile:
    """Return a wallet's public display names from Polymarket Gamma.

    Args:
        wallet: Hex wallet address to look up.

    Returns:
        The wallet's public name and pseudonym, with blank values as
        ``None``.

    Raises:
        ClientException: If the wallet address is malformed.
        NotFoundException: If Gamma has no public profile for the wallet.
        ServiceUnavailableException: If Gamma cannot be reached.
    """
    if WALLET_ADDRESS_PATTERN.fullmatch(wallet) is None:
        raise ClientException(detail="invalid wallet address")
    try:
        return await fetch_wallet_profile(wallet)
    except ProfileNotFoundError as exc:
        raise NotFoundException(
            detail=f"no public profile for wallet {wallet}"
        ) from exc
    except ProfileUnavailableError as exc:
        raise ServiceUnavailableException(
            detail="public profile service unavailable"
        ) from exc


@get("/wallet/{wallet:str}", sync_to_thread=False)
def get_wallet_summary(db: duckdb.DuckDBPyConnection, wallet: str) -> WalletPnlRow:
    """Return the aggregate PnL and activity row for a single trader.

    Args:
        db: Read-only DuckDB connection from the app lifespan.
        wallet: Wallet address (hex) of the trader to look up.

    Returns:
        The trader's aggregate PnL row.

    Raises:
        NotFoundException: If the trader has no resolved positions.
    """
    user = db.execute(WALLET_USER_QUERY, [wallet.lower()]).fetchone()
    if user is None:
        raise NotFoundException(detail=f"no PnL found for trader {wallet}")
    return WalletPnlRow(*user)


@get("/wallet/{wallet:str}/positions", sync_to_thread=False)
def get_wallet_positions(
    db: duckdb.DuckDBPyConnection, wallet: str
) -> list[WalletPositionRow]:
    """Return one trader's per-position PnL tuples.

    Args:
        db: Read-only DuckDB connection from the app lifespan.
        wallet: Wallet address (hex) of the trader to look up.

    Returns:
        One 30-value ``WalletPositionRow`` tuple per position, ordered by
        post-fee PnL descending. Fill-type USD sums (e.g.
        ``buy_market_fills_usd``) default to 0 when the position had no fills
        of that category. Empty when the trader has no resolved positions.
    """
    rows = db.execute(WALLET_POSITIONS_PNL_QUERY, [wallet.lower()]).fetchall()
    return [
        (
            row[0],
            row[1],
            float(row[2]),
            float(row[3]),
            float(row[4]),
            float(row[5]),
            float(row[6]),
            float(row[7]),
            float(row[8]),
            float(row[9]),
            int(row[10]),
            int(row[11]),
            int(row[12]),
            int(row[13]),
            float(row[14]),
            float(row[15]),
            float(row[16]),
            float(row[17]),
            int(row[18]),
            int(row[19]),
            int(row[20]),
            int(row[21]),
            float(row[22]),
            float(row[23]),
            float(row[24]),
            float(row[25]),
            row[26],
            row[27],
            row[28],
            row[29],
        )
        for row in rows
    ]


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
