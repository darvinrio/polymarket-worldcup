import plotly.graph_objects as go
import polars as pl
from loguru import logger
from plotly.subplots import make_subplots

from load import gib_dataset

logger.info("START")

DATA = "best2025"
DATA = "wc"
logger.info(f"Data of {DATA}")

events_enhanced_lf, final_positions_lf = gib_dataset(
    DATA,
)
# 2026-06-22 03:18:16.000 UTC -
TIME_FORMAT = "%Y-%m-%d %H:%M:%S %.3f %Z"

markets_lf = (
    pl.scan_parquet(f"../data/raw/{DATA}_markets.parquet")
    .filter(
        # pl.col("tags").str.contains("Google Search")
    )
    .with_columns(
        pl.col("market_end_time")
        .str.strptime(pl.Datetime, format=TIME_FORMAT)
        .cast(pl.Datetime(time_unit="ms"))
        .alias("market_end_time"),
        pl.col("resolved_on_timestamp")
        .str.strptime(pl.Datetime, format=TIME_FORMAT)
        .cast(pl.Datetime(time_unit="ms"))
        .alias("resolved_on_timestamp"),
    )
)
# logger.debug(markets_lf.collect_schema())
market_final_time_expr = pl.max_horizontal("market_end_time", "resolved_on_timestamp")

# creating a price df
price_df = (
    events_enhanced_lf.filter(
        # filter for clob trades
        pl.col("trade_type").is_in(
            [
                "clob__buy__full_order",
                "clob__sell__full_order",
                "clob__buy__swap_fill",
                "clob__sell__swap_fill",
                "clob__buy__split",
                "clob__sell__merge",
            ]
        )
    )
    .with_columns(
        pl.col("usd").truediv(pl.col("shares_delta").abs()).alias("price"),
    )
    .select(
        "block_time",
        "condition_id",
        "token_id",
        "question",
        "token_outcome",
        "price",
    )
)
resolution_price_df = markets_lf.with_columns(
    market_final_time_expr.alias("block_time"),
    pl.col("condition_id").alias("condition_id"),
    pl.col("token_id").alias("token_id"),
    pl.col("question").alias("question"),
    pl.col("token_outcome").alias("token_outcome"),
    pl.col("settlement_value").alias("price"),
).select(
    "block_time",
    "condition_id",
    "token_id",
    "question",
    "token_outcome",
    "price",
)
final_price_df = pl.concat([price_df, resolution_price_df])

# Donald Trump Market:
# condition_id = "0x7a461888f0011b1730d74422388d76626b800033eb10a8fff4643984fb9f8806"
# d4vd Market:
# condition_id = "0xea17b1284d10617a57f910b2ea63bdef481b1724a4b899d454ff104bea67b657"
# Alpha Racoon:
# wallet = "0xee50a31c3f5a7c77824b12a941a54388a2827ed6"

# World Cup
condition_id = "0x16c981b47490212bbb7d70edcccc419a84ff5771bc85c1b7abae37128975953e"
wallet = "0xd66ef0c37a2a796a2f151a848d9c9e246cc6051f"


dt_price_df = final_price_df.filter(pl.col("condition_id") == condition_id).collect()
ar_activity_df = (
    events_enhanced_lf.sort("trader", "token_id", "block_time")
    .with_columns(
        pl.col("block_time")
        .shift(-1)
        .over(partition_by=["trader", "token_id"])
        .alias("next_block_time"),
        pl.col("block_number")
        .shift(-1)
        .over(partition_by=["trader", "token_id"])
        .alias("next_block_number"),
        pl.col("evt_index")
        .shift(-1)
        .over(partition_by=["trader", "token_id"])
        .alias("next_evt_index"),
    )
    .with_columns(
        pl.col("next_block_time").is_null().alias("is_last_block"),
        pl.col("shares_balances").ge(0).alias("is_gt_0"),
        pl.when(
            (pl.col("next_block_time").is_null()) & (pl.col("shares_balances").ge(0))
        )
        .then(market_final_time_expr)
        .otherwise(pl.col("next_block_time"))
        .alias("next_block_time"),
    )
    .filter((pl.col("trader") == wallet) & (pl.col("condition_id") == condition_id))
    .collect()
)

# asset value
ar_activity_df_enhanced = (
    ar_activity_df.select(
        "block_time",
        "next_block_time",
        "token_id",
        "trader",
        # "condition_id",
        "usd_invested",
        "usd_realized",
        "shares_balances",
    )
    .with_columns(
        pl.col("usd_invested")
        .cum_sum()
        .over(["trader", "token_id"])
        .alias("cumulative_usd_invested"),
        pl.col("usd_realized")
        .cum_sum()
        .over(["trader", "token_id"])
        .alias("cumulative_usd_realized"),
    )
    .join_where(
        dt_price_df,
        pl.col("token_id") == pl.col("token_id_right"),
        # price time >= activity start
        pl.col("block_time_right") >= pl.col("block_time"),
        # price time <  next activity
        pl.col("block_time_right") < pl.col("next_block_time"),
    )
    .select(
        "block_time",
        "block_time_right",
        "token_id",
        "trader",
        "condition_id",
        "question",
        "token_outcome",
        "usd_invested",
        "cumulative_usd_invested",
        "usd_realized",
        "cumulative_usd_realized",
        "shares_balances",
        "price",
    )
    .with_columns(
        pl.col("shares_balances").mul(pl.col("price")).alias("current_value"),
    )
    .with_columns(
        pl.col("current_value")
        .add(pl.col("cumulative_usd_realized"))
        .sub(pl.col("cumulative_usd_invested"))
        .alias("unrealized_pnl"),
    )
)
# logger.debug(f"dt_price_df: {ar_activity_df_enhanced}")
ar_activity_df.write_csv("ar_activity_df.csv")

ROWS = 2
COLS = 2
fig = make_subplots(
    rows=ROWS,
    cols=COLS,
    subplot_titles=("Prices", "Balances", "PnL - YES", "PnL - NO"),
    horizontal_spacing=0.1,
    vertical_spacing=0.15,
)


for token_outcome, group in dt_price_df.group_by("token_outcome"):
    # logger.info(f"Processing token_outcome: {token_outcome}")
    time = group.select("block_time").to_series().to_list()
    price = group.select("price").to_series().to_list()

    fig.add_trace(
        go.Scatter(
            x=time,
            y=price,
            name=token_outcome[0],
            legendgroup="price",
            legendgrouptitle_text="Price",
        ),
        row=1,
        col=1,
    )


for token_outcome, group in ar_activity_df_enhanced.sort(
    "token_outcome", descending=True
).group_by("token_outcome"):
    # logger.info(f"Processing token_outcome: {token_outcome}")
    token = token_outcome[0]
    time = group.select("block_time_right").to_series().to_list()
    shares_balances = group.select("shares_balances").to_series().to_list()
    fig.add_trace(
        go.Scatter(
            x=time,
            y=shares_balances,
            name=token,
            legendgroup="balances",
            legendgrouptitle_text="Balances",
        ),
        row=1,
        col=2,
    )

i = 0
for token_outcome, group in ar_activity_df_enhanced.sort(
    "token_outcome", descending=True
).group_by("token_outcome"):
    # logger.info(f"Processing token_outcome: {token_outcome}")
    time = group.select("block_time_right").to_series().to_list()
    token = token_outcome[0]
    unrealized_pnl = group.select("unrealized_pnl").to_series().to_list()
    current_value = group.select("current_value").to_series().to_list()
    cumulative_usd_invested = (
        group.select("cumulative_usd_invested").to_series().to_list()
    )
    cumulative_usd_realized = (
        group.select("cumulative_usd_realized").to_series().to_list()
    )

    fig.add_trace(
        go.Scatter(
            x=time,
            y=unrealized_pnl,
            name="Unrealized PnL",
            legendgroup=f"usd_{token}",
            legendgrouptitle_text=f"{token}: PnL Breakdown",
        ),
        row=2,
        col=1 + i,
    )

    fig.add_trace(
        go.Scatter(
            x=time,
            y=cumulative_usd_invested,
            name="USD Invested (Cumulative)",
            legendgroup=f"usd_{token}",
            # legendgrouptitle_text=f"PnL Breakdown: {token}",
        ),
        row=2,
        col=1 + i,
    )

    fig.add_trace(
        go.Scatter(
            x=time,
            y=cumulative_usd_realized,
            name="USD Realized (Cumulative)",
            legendgroup=f"usd_{token}",
            # legendgrouptitle_text=f"PnL Breakdown: {token}",
        ),
        row=2,
        col=1 + i,
    )

    fig.add_trace(
        go.Scatter(
            x=time,
            y=current_value,
            name="Current USD Value",
            legendgroup=f"usd_{token}",
            # legendgrouptitle_text=f"PnL Breakdown: {token}",
        ),
        row=2,
        col=1 + i,
    )

    i += 1

title = dt_price_df.select("question").head(1).to_series().to_list()[0]
fig.update_layout(
    height=500 * ROWS,
    width=700 * COLS,
    title={
        "text": f"0xafee trading '{title}'",
        "subtitle": {"text": f"Condition ID: {condition_id} <br>Wallet:{wallet}"},
        "x": 0,
        "xanchor": "left",
        "y": 1,
        "yanchor": "top",
        "pad": {"b": 20, "t": 10, "l": 10, "r": 10},
    },
    template="seaborn",
)

fig.write_html("dt_price.html")
