import polars as pl
from loguru import logger

from schema import TRADE_TYPE_ENUM

DATA = "best2025"
# Yo don't forget the tag filter for google search
# DATA = "wc"

events_enhanced_df = (
    (
        pl.scan_parquet(f"../data/raw/{DATA}_events.parquet").cast(
            {"trade_type": TRADE_TYPE_ENUM}
        )
    )
    .join(
        # filter for google search markets only
        pl.scan_parquet(f"../data/raw/{DATA}_markets.parquet").filter(
            pl.col("tags").str.contains("Google Search")
        ),
        on="token_id",
    )
    .sort("block_number", "evt_index", "batch_evt_index", "token_index")
    .with_columns(
        pl.col("shares_delta")
        .cum_sum()
        .over(["trader", "token_id"])
        .alias("shares_balances")
    )
)

final_positions_df = (
    events_enhanced_df.group_by(["trader", "token_id", "settlement_value"])
    .agg(
        pl.col("shares_delta").sum().alias("final_shares"),
        (pl.col("shares_delta").mul(pl.col("settlement_value")))
        .sum()
        .alias("usd_on_resolution"),
        pl.col("usd_invested").sum(),
        pl.col("usd_realized").sum(),
    )
    .with_columns(
        pl.sum_horizontal(
            "usd_on_resolution", pl.col("usd_invested").neg(), "usd_realized"
        ).alias("pnl")
    )
)

# shares_sanity check
usd_df = final_positions_df.sum()
usd_net = usd_df.select("pnl").collect().item()
if abs(usd_net) > 0.1:
    logger.error(f"Net Flow greater than 0.1: {usd_net}")
else:
    logger.success(f"Marginal Net Flow: {usd_net}")
negative_balances_df = events_enhanced_df.filter(pl.col("shares_balances") < 0)
if not negative_balances_df.head().collect().is_empty():
    logger.warning("Negative balances detected")
else:
    logger.success("No negative balances")

# profitability check
pnl_df = (
    final_positions_df.group_by("trader")
    .agg(pl.col("pnl").sum())
    .sort("pnl", descending=True)
)



# print(events_enhanced_df.head().collect())
# print(events_enhanced_df.collect_schema())
