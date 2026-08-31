from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

import duckdb
from litestar import Litestar, Request

from config import DB_PATH


@asynccontextmanager
async def db_lifespan(app: Litestar) -> AsyncIterator[None]:
    conn = duckdb.connect(DB_PATH, read_only=True)

    app.state.db = conn

    try:
        yield
    finally:
        conn.close()


def provide_db(request: Request):
    return request.app.state.db
