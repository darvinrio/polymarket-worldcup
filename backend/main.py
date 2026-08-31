"""Litestar application entrypoint."""

from litestar import Litestar, get
from litestar.di import Provide

from controllers.daily_kpi_controller import get_daily_kpi
from db import db_lifespan, provide_db


@get("/")
async def hello_there() -> dict[str, str]:
    """Keeping the tradition alive with hello there."""
    return {"hello": "there"}


app = Litestar(
    route_handlers=[get_daily_kpi, hello_there],
    lifespan=[db_lifespan],
    dependencies={"db": Provide(provide_db, sync_to_thread=False)},
)
