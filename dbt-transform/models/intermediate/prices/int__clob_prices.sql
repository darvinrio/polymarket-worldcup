{{ config(materialized='table') }}

with trade_prices as (

    select
        block_time,
        block_number,
        evt_index,
        token_id,
        usd / abs(shares_delta) as price
    from {{ ref('stg__wc_events') }}
    where is_clob

),

resolution_prices as (

    select
        res_block_time as block_time,
        try_cast(res_block_number as bigint) as block_number,
        try_cast(res_evt_index as bigint) as evt_index,
        token_id,
        settlement_value as price
    from {{ ref('stg__wc_markets') }}
    where
        settlement_value is not null
        and res_block_time is not null

),

final as (

    select * from trade_prices
    union all
    select * from resolution_prices

)

select * from final
order by token_id, block_time
