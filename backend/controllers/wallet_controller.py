"""Wallet page endpoint: aggregate and per-position PnL for a single trader."""

import duckdb
from litestar import get
from litestar.exceptions import NotFoundException

from schemas import WalletDetail, WalletPnlRow

WALLET_USER_QUERY = """
SELECT
    trader,
    CAST(pnl AS DOUBLE) AS pnl,
    CAST(pnl_post_fee AS DOUBLE) AS pnl_post_fee,
    position_count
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
    question,
    condition_id,
    token_outcome,
    final_outcome
FROM int_positions_pnl_enriched
WHERE trader = ?
ORDER BY pnl_post_fee DESC
"""


@get("/wallet/{wallet:str}", sync_to_thread=False)
def get_wallet_detail(db: duckdb.DuckDBPyConnection, wallet: str) -> WalletDetail:
    """Return the aggregate PnL and per-position breakdowns for a trader.

    Args:
        db: Read-only DuckDB connection from the app lifespan.
        wallet: Wallet address (hex) of the trader to look up.

    Returns:
        The trader's aggregate PnL plus one 14-value tuple per position.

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
            row[10],  # question
            row[11],  # condition_id
            row[12],  # token_outcome
            row[13],  # final_outcome
        )
        for row in rows
    ]
    return WalletDetail(user=WalletPnlRow(*user), positions=positions)
