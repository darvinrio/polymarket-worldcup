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
        greatest(
            try_cast(market_end_time as timestamp),
            try_cast(resolved_on_timestamp as timestamp)
        ) as block_time,
        cast(null as bigint) as block_number,
        cast(null as bigint) as evt_index,
        token_id,
        settlement_value as price
    from {{ ref('stg__wc_markets') }}
    where
        settlement_value is not null
        and try_cast(resolved_on_timestamp as timestamp) is not null

),

final as (

    select * from trade_prices
    union all
    select * from resolution_prices

)

select * from final
order by token_id, block_time
