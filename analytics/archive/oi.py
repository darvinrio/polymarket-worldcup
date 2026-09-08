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
# condition_id = "0x7a461888f0011b1730d74422388d76626b800033eb10a8fff4643984fb9f8806"
# token_yes = (
#     "108294418470154331012315576418925896822555088973525283627907335955315114276930"
# )
# token_no = (
#     "110180825973586203401768894817809331129104894097494819536337372966324218902403"
# )
# d4vd Market:
condition_id = "0xea17b1284d10617a57f910b2ea63bdef481b1724a4b899d454ff104bea67b657"
token_yes = (
    "59266083370178875282124191940686913388686921997545132180129524954487833756236"
)
token_no = (
    "83238865393012023625284745998646373469468706034025568874200412617200221684254"
)
# Alpha Racoon:
wallet = "0xee50a31c3f5a7c77824b12a941a54388a2827ed6"

# logger.debug(events_enhanced_lf.collect_schema().to_python())

oi_deltas = [
    "merge",
    "split",
    "clob__buy__split",
    "clob__sell__merge",
    "convert_from_no",
    "convert_to_yes",
]

one_condition_lf = (
    events_enhanced_lf.filter(pl.col("condition_id") == condition_id)
    .with_columns(
        pl.when(pl.col("trade_type").is_in(oi_deltas))
        .then(pl.col("shares_delta"))
        .otherwise(pl.lit(0))
        .alias("oi_delta")
    )
    .group_by("block_time")
    .agg(pl.sum("oi_delta"))
    .sort("block_time")
    .with_columns(pl.col("oi_delta").cum_sum().alias("oi"))
).collect()

time = one_condition_lf.select("block_time").to_series().to_list()
oi = one_condition_lf.select("oi").to_series().to_list()

ROWS = 1
COLS = 1
fig = make_subplots(
    rows=ROWS,
    cols=COLS,
    subplot_titles=("Total OI"),
    horizontal_spacing=0.1,
    vertical_spacing=0.15,
)

fig.add_trace(go.Scatter(x=time, y=oi, mode="lines"), row=1, col=1)

fig.write_html("total_oi.html")
