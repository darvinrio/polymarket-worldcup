select
    token_id,
    question,
    event_market_name,
    event_market_id,
    condition_id,
    tags,
    neg_risk,
    market_start_time,
    market_end_time,
    game_start_time,
    resolved_on_timestamp,
    orders_end_time,
    final_outcome,
    token_outcome,
    settlement_value,
    res_block_time,
    res_block_number,
    res_evt_index
from {{ source('raw', 'wc_markets') }}
order by token_id
