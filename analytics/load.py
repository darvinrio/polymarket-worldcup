from typing import Literal

import polars as pl

from schema import TRADE_TYPE_ENUM


def gib_dataset(
    data: Literal["wc", "best2025"], market_filter: pl.Expr | None = None
) -> tuple[pl.LazyFrame, pl.LazyFrame]:
    if market_filter is None:
        market_filter = (data == "wc") | pl.col("tags").str.contains("Google Search")

    events_enhanced_lf = (
        (
            pl.scan_parquet(f"../data/raw/{data}_events.parquet").cast(
                {"trade_type": TRADE_TYPE_ENUM}
            )
        )
        .join(
            # filter for google search markets only
            pl.scan_parquet(f"../data/raw/{data}_markets.parquet").filter(
                market_filter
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

    cols = events_enhanced_lf.collect_schema()
    if "usd_fee" not in cols:
        events_enhanced_lf = events_enhanced_lf.with_columns(
            pl.lit(0.0).alias("usd_fee")
        )

    final_positions_lf = (
        events_enhanced_lf.group_by(["trader", "token_id", "settlement_value"])
        .agg(
            pl.col("shares_delta").sum().alias("final_shares"),
            pl.col("usd_fee").sum().alias("usd_fee"),
            (pl.col("shares_delta").mul(pl.col("settlement_value")))
            .sum()
            .alias("usd_on_resolution"),
            pl.col("usd_invested").sum(),
            pl.col("usd_realized").sum(),
        )
        .with_columns(
            pl.sum_horizontal(
                "usd_on_resolution", pl.col("usd_invested").neg(), "usd_realized"
            ).alias("pnl"),
            pl.sum_horizontal(
                "usd_on_resolution",
                pl.col("usd_invested").neg(),
                "usd_realized",
                pl.col("usd_fee").neg(),
            ).alias("pnl_post_fee"),
        )
    )

    return events_enhanced_lf, final_positions_lf
