from litestar import Litestar, get

from controllers.daily_kpi_controller import kpi_router
from db import db_lifespan, provide_db


@get("/")
async def hello_there() -> dict[str, str]:
    """Keeping the tradition alive with hello there."""
    return {"hello": "there"}


app = Litestar(
    route_handlers=[kpi_router, hello_there],
    lifespan=[db_lifespan],
    dependencies={"db": provide_db},
)
