"""Litestar application entrypoint."""

from litestar import Litestar, get
from litestar.di import Provide

from controllers.overall_controller import (
    get_overall_daily_kpi,
    get_overall_wallet_pnl_buckets,
    get_overall_wallet_pnl_pie,
    get_overall_wallet_pnl_ranking,
)
from controllers.token_controller import (
    get_token,
    get_token_hourly_kpis,
    get_token_price,
    get_token_trader_pnl_buckets,
    get_token_trader_pnl_pie,
    get_token_trader_ranking,
)
from controllers.volume_controller import get_overall_daily_volumes
from controllers.wallet_controller import (
    get_wallet_position_buckets,
    get_wallet_position_pie,
    get_wallet_positions,
    get_wallet_profile,
    get_wallet_summary,
)
from db import db_lifespan, provide_db


@get("/")
async def hello_there() -> dict[str, str]:
    """Keeping the tradition alive with hello there."""
    return {"hello": "there"}


app = Litestar(
    route_handlers=[
        get_overall_daily_kpi,
        get_overall_wallet_pnl_ranking,
        get_overall_wallet_pnl_buckets,
        get_overall_wallet_pnl_pie,
        get_wallet_summary,
        get_wallet_profile,
        get_wallet_positions,
        get_wallet_position_buckets,
        get_wallet_position_pie,
        get_token,
        get_token_price,
        get_token_hourly_kpis,
        get_token_trader_pnl_buckets,
        get_token_trader_pnl_pie,
        get_token_trader_ranking,
        get_overall_daily_volumes,
        hello_there,
    ],
    lifespan=[db_lifespan],
    dependencies={"db": Provide(provide_db, sync_to_thread=False)},
)
