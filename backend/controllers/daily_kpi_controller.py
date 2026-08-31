import duckdb
from litestar import Router, get


@get("/daily_kpi")
def get_daily_kpi(db: duckdb.DuckDBPyConnection) -> list:
    result = db.execute("SELECT * FROM fct_daily_metrics").fetchall()
    return result


kpi_router = Router(path="/daily_kpi", route_handlers=[get_daily_kpi])
