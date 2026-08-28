import polars as pl
from loguru import logger

from load import gib_dataset

# DATA = "best2025"
DATA = "wc"

events_enhanced_lf, final_positions_lf = gib_dataset(DATA)

# shares_sanity check
usd_lf = final_positions_lf.sum()
usd_net = usd_lf.select("pnl").collect().item()
if abs(usd_net) > 0.1:
    logger.error(f"Net Flow greater than 0.1: {usd_net}")
else:
    logger.success(f"Marginal Net Flow: {usd_net}")
negative_balances_lf = events_enhanced_lf.filter(pl.col("shares_balances") < 0)
if not negative_balances_lf.head().collect().is_empty():
    logger.warning("Negative balances detected")
else:
    logger.success("No negative balances")

# profitability check
pnl_lf = (
    final_positions_lf.group_by("trader")
    .agg(pl.col("pnl").sum())
    .sort("pnl", descending=True)
)
logger.info(pnl_lf.head().collect())
logger.info(pnl_lf.tail().collect())
