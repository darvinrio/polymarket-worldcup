{{ config(materialized='table') }}

with positions as (

    select * from {{ ref('int__positions__summary') }}

),

final as (

    select
        trader,
        sum(pnl) as pnl,
        sum(pnl_post_fee) as pnl_post_fee,
        count(*) as position_count,
        sum(usd_fee) as usd_fee,
        sum(usd_on_resolution) as usd_on_resolution,
        sum(usd_invested) as usd_invested,
        sum(usd_realized) as usd_realized,
        sum(buy_market_fills) as buy_market_fills,
        sum(sell_market_fills) as sell_market_fills,
        sum(buy_limit_fills) as buy_limit_fills,
        sum(sell_limit_fills) as sell_limit_fills,
        sum(buy_market_fills_usd) as buy_market_fills_usd,
        sum(sell_market_fills_usd) as sell_market_fills_usd,
        sum(buy_limit_fills_usd) as buy_limit_fills_usd,
        sum(sell_limit_fills_usd) as sell_limit_fills_usd,
        sum(split_count) as split_count,
        sum(merge_count) as merge_count,
        sum(convert_count) as convert_count,
        sum(transfer_count) as transfer_count,
        sum(split_count_usd) as split_count_usd,
        sum(merge_count_usd) as merge_count_usd,
        sum(convert_count_usd) as convert_count_usd,
        sum(transfer_count_usd) as transfer_count_usd
    from positions
    group by 1

)

select * from final
where pnl_post_fee is not null
order by trader