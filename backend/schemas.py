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
