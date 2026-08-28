import plotly.express as px
import polars as pl
from loguru import logger

from load import gib_dataset
from utils.fmt_number import millify_pl

DATA = "best2025"
# DATA = "wc"

events_enhanced_lf, final_positions_lf = gib_dataset(DATA)

# profitability
pnl_lf = (
    (
        final_positions_lf.group_by("trader")
        .agg(pl.col("pnl").sum())
        .sort("pnl", descending=True)
    )
    .with_columns(
        pl.when(pl.col("pnl").is_between(-1, 1))
        .then(pl.lit(0))
        .otherwise(pl.col("pnl").abs().log10())
        .alias("unsigned_log10"),
        pl.col("pnl").sign().alias("pnl_sign"),
    )
    .with_columns(
        pl.col("unsigned_log10").floor().mul(pl.col("pnl_sign")).alias("signed_log10")
    )
    .with_columns(
        pl.when(pl.col("signed_log10").eq(0))
        .then(pl.lit(-10))
        .otherwise(pl.lit(10).pow(pl.col("signed_log10").abs()).mul(pl.col("pnl_sign")))
        .alias("bucket_low"),
        pl.when(pl.col("signed_log10").eq(0))
        .then(pl.lit(10))
        .otherwise(
            pl.lit(10).pow(pl.col("signed_log10").abs().add(1)).mul(pl.col("pnl_sign"))
        )
        .alias("bucket_high"),
    )
)
# logger.info(pnl_lf.head().collect())
# logger.info(pnl_lf.tail().collect())

pnl_buckets_lf = (
    pnl_lf.group_by("signed_log10", "bucket_low", "bucket_high")
    .agg(
        pl.count("trader").alias("count"),
        # pl.min("pnl").alias("min_pnl"),
        # pl.max("pnl").alias("max_pnl"),
    )
    .sort("bucket_low")
).with_columns(
    pl.concat_str(
        [
            millify_pl(pl.col("bucket_low")).cast(pl.Utf8),
            pl.lit(" to "),
            millify_pl(pl.col("bucket_high")).cast(pl.Utf8),
        ]
    ).alias("bucket_range"),
    pl.col("count").cum_sum().alias("cum_count"),
)
pnl_buckets_df = pnl_buckets_lf.collect()


fig = px.bar(pnl_buckets_df, x="bucket_range", y="count")
fig.add_trace(
    px.line(pnl_buckets_df, x="bucket_range", y="cum_count", color="orange").data[0]
)
fig.write_html("pnl_buckets.html")

logger.info(pnl_buckets_df)
pnl_buckets_df.write_csv("pnl_buckets.csv")


# logger.info(pnl_lf.head().collect())
# logger.info(pnl_lf.tail().collect())


# logger.info(events_enhanced_lf.head().collect())
# logger.info(events_enhanced_lf.collect_schema())
