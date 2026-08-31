from typing import Literal

import plotly.graph_objects as go
import polars as pl
from loguru import logger
from plotly.subplots import make_subplots

from load import gib_dataset
from utils.fmt_number import millify, millify_pl

# DATA = "best2025"
DATA = "wc"
logger.info(f"Data of {DATA}")

events_enhanced_lf, final_positions_lf = gib_dataset(
    DATA,
    pl.col("event_market_id").eq(
        # world cup winner event id
        "0xb5c32a9acd39848acad4913ac4cd49c5de2afcc9d23a8a7ba2419375fab87400"
    ),
)

# # profitability
# pnl_lf = (
#     (
#         final_positions_lf.group_by("trader")
#         .agg(pl.col("pnl").sum(), pl.col("pnl_post_fee").sum())
#         .sort("pnl", descending=True)
#     )
#     .with_columns(bucket_pl("pnl"), bucket_pl("pnl_post_fee"))
#     .unnest(["pnl_bucket", "pnl_post_fee_bucket"])
# )
# pnl_lf.collect().write_parquet(f"tmp/{DATA}_pnl_lf.parquet")
# pnl_winner_lf = (
#     (
#         final_positions_lf.group_by("trader")
#         .agg(pl.col("pnl").sum(), pl.col("pnl_post_fee").sum())
#         .sort("pnl", descending=True)
#     )
#     .with_columns(bucket_pl("pnl"), bucket_pl("pnl_post_fee"))
#     .unnest(["pnl_bucket", "pnl_post_fee_bucket"])
# )
# pnl_winner_lf.collect().write_parquet(f"tmp/{DATA}_pnl_winner_lf.parquet")

pnl_df = pl.scan_parquet(f"tmp/{DATA}_pnl_lf.parquet").collect()
pnl_winner_df = pl.scan_parquet(f"tmp/{DATA}_pnl_winner_lf.parquet").collect()


def pl_prep_dist_n_pie(
    df: pl.DataFrame,
    col: Literal["pnl", "pnl_post_fee"] = "pnl",
) -> tuple[int, float, pl.DataFrame]:

    total = df.height
    median = df.select(PNL_COL).to_series().median()
    enhanced_df = (
        df.group_by(
            f"{col}_signed_log10",
            f"{col}_bucket_low",
            f"{col}_bucket_high",
        )
        .agg(pl.count("trader").alias("count"))
        .sort(f"{col}_bucket_low")
        .with_columns(pl.cum_sum("count").alias("cum_count"))
        .with_columns((pl.col("cum_count") / total * 100).alias("cum_pct"))
        .with_columns(
            # prep for dist
            pl.concat_str(
                [
                    millify_pl(pl.col(f"{col}_bucket_low")).cast(pl.Utf8),
                    pl.lit(" to "),
                    millify_pl(pl.col(f"{col}_bucket_high")).cast(pl.Utf8),
                ]
            ).alias("bucket_range"),
            # prep for pie
            pl.when(pl.col(f"{col}_bucket_high").lt(-100))
            .then(pl.lit("Significant Loss ($-100+)"))
            .when(pl.col(f"{col}_bucket_high").lt(0))
            .then(pl.lit("Small Loss ($-100 to $0)"))
            .when(pl.col(f"{col}_bucket_high").lt(100))
            .then(pl.lit("Small Gain ($0 to $100)"))
            .otherwise(pl.lit("Positive ($100+)"))
            .alias("pie_bucket"),
        )
    )

    return total, median, enhanced_df


PNL_COL = "pnl_post_fee"


def plot_dist(
    df: pl.DataFrame,
    buckets_df: pl.DataFrame,
    total: int,
    median: float,
    fig: go.Figure,
    row: int,
    col: int,
    legend_group: str = "pnl",
    legend_title: str = "PnL",
    bar_color: str = "cornflowerblue",
    cdf_color: str = "royalblue",
    cdf_pct_color: str = "lightsteelblue",
) -> go.Figure:
    pct_lt_neg_100 = df.filter(pl.col(PNL_COL) < -100).height / df.height * 100
    pct_gt_100 = df.filter(pl.col(PNL_COL) > 100).height / df.height * 100

    x = buckets_df.select("bucket_range").to_series().to_list()
    y = buckets_df.select("count").to_series().to_list()
    cdf = buckets_df.select("cum_count").to_series().to_list()
    pct_cdf = buckets_df.select("cum_pct").to_series().to_list()

    # add bar
    fig.add_trace(
        go.Bar(
            x=x,
            y=y,
            name="Count",
            legendgroup=legend_group,
            legendgrouptitle_text=legend_title,
            marker_color=bar_color,
        ),
        row=row,
        col=col,
    )
    # add cdf
    fig.add_trace(
        go.Scatter(
            x=x,
            y=cdf,
            name="Cumulative",
            legendgroup=legend_group,
            legendgrouptitle_text=legend_title,
            marker_color=cdf_color,
        ),
        row=row,
        col=col,
    )
    # add cdf percent
    fig.add_trace(
        go.Scatter(
            x=x,
            y=pct_cdf,
            name="Cumulative %",
            legendgroup=legend_group,
            legendgrouptitle_text=legend_title,
            marker_color=cdf_pct_color,
            line={"dash": "dot"},
        ),
        row=row,
        col=col,
        secondary_y=True,
    )
    # add annotation
    fig.add_annotation(
        text=(
            f"Total: {millify(total)}<br>"
            f"Median: {millify(median)}<br>"
            f"Users with PnL< -100: {pct_lt_neg_100:.1f}%<br>"
            f"Users with PnL> 100: {pct_gt_100:.1f}%"
        ),
        align="left",
        xref="x domain",
        yref="y domain",
        x=0.02,
        y=0.98,
        showarrow=False,
        row=row,
        col=col,
    )

    return fig


def plot_pie(bucket_df: pl.DataFrame, fig: go.Figure, row: int, col: int) -> go.Figure:

    pie_agg_df = (
        bucket_df.group_by("pie_bucket")
        .agg(pl.sum("count"))
        .sort("count", descending=True)
    )

    pie_labels = pie_agg_df.select("pie_bucket").to_series().to_list()
    pie_values = pie_agg_df.select("count").to_series().to_list()
    fig.add_trace(
        go.Pie(
            labels=pie_labels,
            values=pie_values,
            name="PnL Buckets",
            textinfo="label+percent",
            hole=0.3,
            pull=[0, 0, 0, 0.2],
            legendgroup="pie",
            legendgrouptitle_text="PnL Buckets",
        ),
        row=row,
        col=col,
    )

    return fig


fig = make_subplots(
    rows=2,
    cols=2,
    subplot_titles=(
        "PnL (All Markets)",
        "PnL (Winner Market only)",
        "PnL Pie (All Markets)",
        "PnL Pie (Winner Market only)",
    ),
    specs=[
        [{"type": "xy", "secondary_y": True}, {"type": "xy", "secondary_y": True}],
        [{"type": "pie"}, {"type": "pie"}],
    ],
    horizontal_spacing=0.1,
    vertical_spacing=0.15,
)

total_traders, median_pnl, pnl_buckets_df = pl_prep_dist_n_pie(pnl_df, PNL_COL)
total_winner_traders, winner_median_pnl, pnl_winner_buckets_df = pl_prep_dist_n_pie(
    pnl_winner_df, PNL_COL
)

pnl_plot = plot_dist(
    df=pnl_df,
    buckets_df=pnl_buckets_df,
    median=median_pnl,
    total=total_traders,
    fig=fig,
    row=1,
    col=1,
    legend_group="pnl",
    legend_title="All Markets",
)
pnl_winner_plot = plot_dist(
    df=pnl_winner_df,
    buckets_df=pnl_winner_buckets_df,
    median=winner_median_pnl,
    total=total_winner_traders,
    fig=fig,
    row=1,
    col=2,
    legend_group="pnl_win",
    legend_title="Winner Market only",
    bar_color="darksalmon",
    cdf_color="coral",
    cdf_pct_color="lightsalmon",
)
pnl_pie_plot = plot_pie(pnl_buckets_df, fig, 2, 1)
pnl_winner_pie_plot = plot_pie(pnl_winner_buckets_df, fig, 2, 2)

# FIG_LINE_COLOR = "seashell"
# BACKGROUND_COLOR = "slategray"
# BACKGROUND_COLOR_2 = "lightslategrey"
fig.update_xaxes(title_text="Buckets")
fig.update_yaxes(title_text="# of traders")
fig.update_yaxes(title_text="% of traders", secondary_y=True)

fig.update_layout(
    height=600 * 2,
    width=900 * 2,
    title={
        "text": "PnL Distribution of All World Cup Markets and the World Cup Winner Market",
        "subtitle": {
            "text": "All World Cup Markets are selected by filtering for 'World Cup' tag <br>"
            + "The World Cup Winner Market is selected by filtering for event id `0xb5c32a9acd39848acad4913ac4cd49c5de2afcc9d23a8a7ba2419375fab87400`"
        },
        "x": 0,
        "xanchor": "left",
        "y": 1,
        "yanchor": "top",
        "pad": {"b": 20, "t": 10, "l": 10, "r": 10},
    },
    template="seaborn",
    font={
        # "family": "Merriweather, serif",
        # "color": FIG_LINE_COLOR,  # light white / off-white text
    },
    # paper_bgcolor=BACKGROUND_COLOR_2,
    # plot_bgcolor=BACKGROUND_COLOR,
)
# fig.update_xaxes(color=FIG_LINE_COLOR, linecolor=FIG_LINE_COLOR)
# fig.update_yaxes(
#     color=FIG_LINE_COLOR, gridcolor=FIG_LINE_COLOR, linecolor=FIG_LINE_COLOR
# )
fig.write_html("pnl_buckets.html")

############################ CHART JS
# payload = {
#     "title": "PnL and PnL Post Fee buckets",
#     "subtitle": f"Total users: {total_traders} — doesn't look much different with fees",
#     "pnl": {
#         "heading": "PnL",
#         "labels": x_pnl,
#         "counts": y_pnl,
#         "cdf": cdf_pnl,
#         "pct_cdf": pct_cdf_pnl,
#         "stats": [
#             ["Median", millify(median_pnl)],
#             ["PnL < -100", f"{pct_pnl_lt_neg100:.1f}%"],
#             ["PnL > 100", f"{pct_pnl_gt_100:.1f}%"],
#         ],
#     },
#     "pnl_post_fee": {
#         "heading": "PnL Post Fee",
#         "labels": x_pnl_post_fee,
#         "counts": y_pnl_post_fee,
#         "cdf": cdf_pnl_post_fee,
#         "pct_cdf": pct_cdf_pnl_post_fee,
#         "stats": [
#             ["Median", millify(median_pnl_post_fee)],
#             ["PnL < -100", f"{pct_post_fee_lt_neg100:.1f}%"],
#             ["PnL > 100", f"{pct_post_fee_gt_100:.1f}%"],
#         ],
#     },
# }

# template = (Path(__file__).parent / "chartjs_template.html").read_text()
# Path("pnl_buckets_chartjs.html").write_text(
#     template.replace("__DATA__", json.dumps(payload))
# )
