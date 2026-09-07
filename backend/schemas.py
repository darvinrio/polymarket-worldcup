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
    """Aggregate PnL and activity for a single trader."""

    trader: str
    pnl: float
    pnl_post_fee: float
    position_count: int
    usd_fee: float
    usd_on_resolution: float
    usd_invested: float
    usd_realized: float
    buy_market_fills: int
    sell_market_fills: int
    buy_limit_fills: int
    sell_limit_fills: int
    buy_market_fills_usd: float
    sell_market_fills_usd: float
    buy_limit_fills_usd: float
    sell_limit_fills_usd: float
    split_count: int
    merge_count: int
    convert_count: int
    transfer_count: int
    split_count_usd: float
    merge_count_usd: float
    convert_count_usd: float
    transfer_count_usd: float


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
            int,  # buy_market_fills
            int,  # sell_market_fills
            int,  # buy_limit_fills
            int,  # sell_limit_fills
            float,  # buy_market_fills_usd
            float,  # sell_market_fills_usd
            float,  # buy_limit_fills_usd
            float,  # sell_limit_fills_usd
            int,  # split_count
            int,  # merge_count
            int,  # convert_count
            int,  # transfer_count
            float,  # split_count_usd
            float,  # merge_count_usd
            float,  # convert_count_usd
            float,  # transfer_count_usd
            str,  # question
            str,  # condition_id
            str,  # token_outcome
            str,  # final_outcome
        ]
    ]
