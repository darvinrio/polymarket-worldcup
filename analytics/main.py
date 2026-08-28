import plotly.express as px
import polars as pl
from loguru import logger

from load import gib_dataset
from utils.bucket import bucket_pl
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
    .with_columns(bucket_pl("pnl"))
    .unnest("pnl_bucket")
)
# logger.info(pnl_lf.head().collect())
# logger.info(pnl_lf.tail().collect())

pnl_buckets_lf = (
    pnl_lf.group_by("pnl_signed_log10", "pnl_bucket_low", "pnl_bucket_high")
    .agg(
        pl.count("trader").alias("count"),
        # pl.min("pnl").alias("min_pnl"),
        # pl.max("pnl").alias("max_pnl"),
    )
    .sort("pnl_bucket_low")
).with_columns(
    pl.concat_str(
        [
            millify_pl(pl.col("pnl_bucket_low")).cast(pl.Utf8),
            pl.lit(" to "),
            millify_pl(pl.col("pnl_bucket_high")).cast(pl.Utf8),
        ]
    ).alias("bucket_range"),
    pl.col("count").cum_sum().alias("cum_count"),
)
pnl_buckets_df = pnl_buckets_lf.collect()


fig = px.bar(pnl_buckets_df, x="bucket_range", y="count")
fig.add_trace(px.line(pnl_buckets_df, x="bucket_range", y="cum_count").data[0])
fig.write_html("pnl_buckets.html")

logger.info(pnl_buckets_df)
pnl_buckets_df.write_csv("pnl_buckets.csv")


# logger.info(pnl_lf.head().collect())
# logger.info(pnl_lf.tail().collect())


# logger.info(events_enhanced_lf.head().collect())
# logger.info(events_enhanced_lf.collect_schema())
