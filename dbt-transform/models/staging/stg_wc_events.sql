select
    block_time,
    cast(block_time as date) as metric_date,
    tx_hash,
    token_id,
    trader,
    trade_type,
    usd,
    shares_delta,
    usd_fee,
    usd_invested,
    usd_realized,
    abs(shares_delta) as shares_notional,
    starts_with(trade_type, 'clob__') as is_clob
from {{ source('raw', 'wc_events') }}
