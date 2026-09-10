import plotly.graph_objects as go
import polars as pl
from loguru import logger
from plotly.subplots import make_subplots

from load import gib_dataset

logger.info("START")

DATA = "best2025"
# DATA = "wc"
logger.info(f"Data of {DATA}")

events_enhanced_lf, final_positions_lf = gib_dataset(
    DATA,
)
# 2026-06-22 03:18:16.000 UTC -
TIME_FORMAT = "%Y-%m-%d %H:%M:%S %.3f %Z"


# Donald Trump Market:
condition_id = "0x7a461888f0011b1730d74422388d76626b800033eb10a8fff4643984fb9f8806"
token_yes = (
    "108294418470154331012315576418925896822555088973525283627907335955315114276930"
)
token_no = (
    "110180825973586203401768894817809331129104894097494819536337372966324218902403"
)
# d4vd Market:
# condition_id = "0xea17b1284d10617a57f910b2ea63bdef481b1724a4b899d454ff104bea67b657"
# token_yes = (
#     "59266083370178875282124191940686913388686921997545132180129524954487833756236"
# )
# token_no = (
#     "83238865393012023625284745998646373469468706034025568874200412617200221684254"
# )
# Alpha Racoon:
wallet = "0xee50a31c3f5a7c77824b12a941a54388a2827ed6"

# logger.debug(events_enhanced_lf.collect_schema().to_python())

full_orders = [
    "clob__buy__full_order",
    "clob__sell__full_order",
]


def pl_zero_to_smol(x: pl.Expr | str) -> pl.Expr:
    if isinstance(x, str):
        x = pl.col(x)
    return pl.when(x.eq(pl.lit(0))).then(pl.lit(1e-6)).otherwise(x)


def pl_cum_mean(x: pl.Expr | str) -> pl.Expr:
    if isinstance(x, str):
        x = pl.col(x)
    return x.cum_sum().truediv(x.cum_count())


one_condition_lf = (
    events_enhanced_lf.filter(pl.col("condition_id") == condition_id)
    .group_by("trader", "token_id")
    .agg(
        pl.col("shares_delta").sum().alias("final_shares"),
        pl.col("block_time").min().alias("first_block_time"),
    )
    .with_columns(
        pl.when(pl.col("token_id").eq(token_no))
        .then(pl.col("final_shares"))
        .otherwise(pl.lit(0))
        .alias("no_shares"),
        pl.when(pl.col("token_id").eq(token_yes))
        .then(pl.col("final_shares"))
        .otherwise(pl.lit(0))
        .alias("yes_shares"),
    )
    .group_by("trader")
    .agg(
        pl.col("yes_shares").sum().alias("yes_shares"),
        pl.col("no_shares").sum().alias("no_shares"),
        pl.col("first_block_time").min().alias("first_block_time"),
    )
    .with_columns(
        pl_zero_to_smol("yes_shares").alias("yes_shares"),
        pl_zero_to_smol("no_shares").alias("no_shares"),
    )
).collect()

logger.debug(one_condition_lf.head())

yes = one_condition_lf.select("yes_shares").to_series().to_list()
no = one_condition_lf.select("no_shares").to_series().to_list()
first_ts = one_condition_lf.select("first_block_time").to_series().to_list()

alpha_lf = one_condition_lf.filter(pl.col("trader").eq(wallet))
yes_alpha = alpha_lf.select("yes_shares").to_series().to_list()
no_alpha = alpha_lf.select("no_shares").to_series().to_list()
first_ts_alpha = alpha_lf.select("first_block_time").to_series().to_list()

ROWS = 1
COLS = 1
fig = make_subplots(
    rows=ROWS,
    cols=COLS,
    specs=[[{"type": "scene"}]],
    subplot_titles=("Total cum_mean_notional"),
    horizontal_spacing=0.1,
    vertical_spacing=0.15,
)

fig.add_trace(
    go.Scatter3d(x=yes, y=no, z=first_ts, mode="markers", name="YES/NO balance"),
    row=1,
    col=1,
)
fig.add_trace(
    go.Scatter3d(
        x=yes_alpha,
        y=no_alpha,
        z=first_ts_alpha,
        mode="markers",
        name="Alpha Racoon Trades",
    ),
    row=1,
    col=1,
)

fig.update_xaxes(type="log")
fig.update_yaxes(type="log")
fig.update_layout(
    # height=700 * ROWS,
    # width=900 * COLS,
    template="plotly_dark",
    scene={
        "xaxis": {"title": "Yes Balance", "type": "log"},
        "yaxis": {"title": "No Balance", "type": "log"},
        "zaxis": {"title": "First Trade Time"},
    },
)

fig.write_html("balances.html")
