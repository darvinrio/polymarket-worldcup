"""Database connection setup for the backend."""

from collections.abc import AsyncGenerator
from contextlib import asynccontextmanager

import duckdb
from litestar import Litestar, Request

from config import DB_PATH


@asynccontextmanager
async def db_lifespan(app: Litestar) -> AsyncGenerator[None]:
    """Open a read-only DuckDB connection for the app lifetime.

    Args:
        app: The Litestar application instance.

    Yields:
        None once the connection is stored on app state.
    """
    conn = duckdb.connect(DB_PATH, read_only=True)

    app.state.db = conn

    try:
        yield
    finally:
        conn.close()


def provide_db(request: Request) -> duckdb.DuckDBPyConnection:
    """Provide the app-wide DuckDB connection to handlers.

    Args:
        request: The incoming request.

    Returns:
        The read-only DuckDB connection stored on app state.
    """
    return request.app.state.db
