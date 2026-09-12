import polars as pl

FILE_PATH = "../polymarket_search_markets.csv"

SCHEMA = {
    "token_id": pl.String,
    "question": pl.String,
    "event_market_name": pl.String,
    "event_market_id": pl.String,
    "condition_id": pl.String,
    "tags": pl.String,
    "neg_risk": pl.Boolean,
    "market_start_time": pl.String,
    "market_end_time": pl.String,
    "game_start_time": pl.String,
    "resolved_on_timestamp": pl.String,
    "orders_end_time": pl.String,
    "final_outcome": pl.String,
    "token_outcome": pl.String,
    "settlement_value": pl.Decimal(scale=6),
    "res_block_time": pl.String,
    "res_block_number": pl.String,
    "res_evt_index": pl.String,
}

DATE_COLS = [
    "market_start_time",
    "market_end_time",
    "game_start_time",
    "resolved_on_timestamp",
    "orders_end_time",
    "res_block_time",
]

# ======================================================
# Read CSV and write to Parquet
# ======================================================


def date_parse(date_col: pl.Expr) -> pl.Expr:
    return date_col.str.to_datetime("%Y-%m-%d %H:%M:%S%.3f UTC")


df = pl.read_csv(FILE_PATH, schema=SCHEMA).with_columns(
    [date_parse(pl.col(col)) for col in DATE_COLS]
)
df.write_parquet("raw/wc_markets.parquet")
