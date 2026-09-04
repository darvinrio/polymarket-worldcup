"""Response schemas for the API."""

from datetime import date

from msgspec import Struct


class DailyKpi(Struct):
    """Daily aggregated platform metrics."""

    metric_date: date
    dau: int
    new_users: int
    returning_users: int
    total_users: int
    volume_shares_notional: float
    volume_usd: float
    clob_dau: int
    clob_new_users: int
    clob_returning_users: int
    clob_total_users: int
    clob_volume_shares_notional: float
    clob_volume_usd: float


class WalletPnlRow(Struct):
    """Aggregate post-fee PnL for a single trader."""

    trader: str
    pnl: float
    pnl_post_fee: float
    position_count: int


class WalletPnlRanking(Struct):
    """Top and bottom traders by aggregate post-fee PnL."""

    top: list[WalletPnlRow]
    bottom: list[WalletPnlRow]


class WalletPnlBucket(Struct):
    """One signed power-of-10 PnL bucket."""

    pnl_post_fee_bucket_low: float
    pnl_post_fee_bucket_high: float
    trader_count: int
    trader_pct: float
    pnl_post_fee_sum: float


class WalletPnlPie(Struct):
    """One coarse gain/loss band over post-fee user PnL."""

    pie_bucket: str
    trader_count: int
    trader_pct: float
    pnl_post_fee_sum: float


class WalletPositionBucket(Struct):
    """One signed power-of-10 PnL bucket over a trader's positions."""

    pnl_post_fee_bucket_low: float
    pnl_post_fee_bucket_high: float
    position_count: int
    position_pct: float
    pnl_post_fee_sum: float


class WalletPositionPie(Struct):
    """One coarse gain/loss band over a trader's positions."""

    pie_bucket: str
    position_count: int
    position_pct: float
    pnl_post_fee_sum: float


class WalletDetail(Struct):
    """Combined aggregate and per-position PnL payload for the wallet page."""

    user: WalletPnlRow
    positions: list[
        tuple[
            str,  # position_key
            str,  # token_id
            float,  # settlement_value
            float,  # final_shares
            float,  # usd_fee
            float,  # usd_on_resolution
            float,  # usd_invested
            float,  # usd_realized
            float,  # pnl
            float,  # pnl_post_fee
            str,  # question
            str,  # condition_id
            str,  # token_outcome
            str,  # final_outcome
        ]
    ]
