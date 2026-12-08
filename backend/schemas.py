"""Response schemas for the API."""

from datetime import date, datetime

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


class DailyVolume(Struct):
    """Daily trade volumes in notional shares and USD, scoped by CLOB flow."""

    metric_date: date
    volume_notional: float
    volume_usd: float
    clob_volume_notional: float
    clob_volume_usd: float
    clob_full_order_buy_volume_notional: float
    clob_full_order_buy_volume_usd: float
    clob_full_order_sell_volume_notional: float
    clob_full_order_sell_volume_usd: float
    clob_full_order_volume_notional: float
    clob_full_order_volume_usd: float
    clob_split_buy_volume_notional: float
    clob_split_buy_volume_usd: float
    clob_merge_sell_volume_notional: float
    clob_merge_sell_volume_usd: float
    clob_extended_buy_volume_notional: float
    clob_extended_buy_volume_usd: float
    clob_extended_sell_volume_notional: float
    clob_extended_sell_volume_usd: float
    clob_extended_volume_notional: float
    clob_extended_volume_usd: float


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


class WalletProfile(Struct):
    """Public display names for a wallet from Polymarket Gamma."""

    name: str | None
    pseudonym: str | None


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


type WalletPositionRow = tuple[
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
"""One resolved position as a fixed 30-value tuple; tag order is fixed and
mirrored by the frontend `WalletPosition` type (see spec 001)."""


class TokenCandle(Struct):
    """One 5-minute OHLC price candle for a token."""

    bucket_start: datetime
    open: float
    high: float
    low: float
    close: float
    n_entries: int


class TokenHourlyMetric(Struct):
    """One hour of trading activity for a token."""

    bucket_start: datetime
    active_traders: int
    new_traders: int
    volume_shares_notional: float
    volume_usd: float


class TokenTraderRankRow(Struct):
    """One trader's PnL restricted to a single token."""

    trader: str
    pnl: float
    pnl_post_fee: float


class TokenTraderRanking(Struct):
    """Top and bottom traders by post-fee PnL on one token."""

    top: list[TokenTraderRankRow]
    bottom: list[TokenTraderRankRow]


class TokenMarket(Struct):
    """One token's market metadata row from stg__wc_markets."""

    token_id: str
    question: str
    event_market_name: str
    event_market_id: str
    condition_id: str
    tags: str
    neg_risk: bool
    market_start_time: str | None
    market_end_time: str | None
    resolved_on_timestamp: str | None
    orders_end_time: str | None
    final_outcome: str | None
    token_outcome: str | None
    settlement_value: float | None


class TokenDetail(Struct):
    """A token together with its complementary token of the same condition."""

    token: TokenMarket
    complementary: TokenMarket


type TokenMarketRow = tuple[
    str,  # token_id
    str,  # question
    str,  # event_market_name
    str,  # event_market_id
    str,  # condition_id
    str,  # tags
    bool,  # neg_risk
    str | None,  # market_start_time
    str | None,  # market_end_time
    str | None,  # resolved_on_timestamp
    str | None,  # orders_end_time
    str | None,  # final_outcome
    str | None,  # token_outcome
    float | None,  # settlement_value
]
"""One stg__wc_markets row as a fixed 14-value tuple in column order."""
