"""Litestar application entrypoint."""

from litestar import Litestar, get
from litestar.di import Provide

from controllers.daily_kpi_controller import get_daily_kpi
from controllers.user_pnl_controller import (
    get_user_pnl_buckets,
    get_user_pnl_pie,
    get_user_pnl_ranking,
    get_user_positions_pnl,
    get_user_total_pnl,
)
from db import db_lifespan, provide_db


@get("/")
async def hello_there() -> dict[str, str]:
    """Keeping the tradition alive with hello there."""
    return {"hello": "there"}


app = Litestar(
    route_handlers=[
        get_daily_kpi,
        get_user_pnl_ranking,
        get_user_pnl_buckets,
        get_user_pnl_pie,
        get_user_total_pnl,
        get_user_positions_pnl,
        hello_there,
    ],
    lifespan=[db_lifespan],
    dependencies={"db": Provide(provide_db, sync_to_thread=False)},
)
