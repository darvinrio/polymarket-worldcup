{{ config(materialized='table') }}

with events as (

    select *
    from {{ ref('stg_wc_events') }}

),

markets as (

    select *
    from {{ ref('stg_wc_markets') }}

),

positions as (

    select
        e.trader,
        e.token_id,
        m.settlement_value,
        sum(e.shares_delta) as final_shares,
        sum(e.usd_fee) as usd_fee,
        sum(e.shares_delta * m.settlement_value) as usd_on_resolution,
        sum(e.usd_invested) as usd_invested,
        sum(e.usd_realized) as usd_realized
    from events e
    inner join markets m using (token_id)
    group by 1, 2, 3

),

final as (

    select
        concat_ws('-', trader, token_id) as position_key,
        trader,
        token_id,
        settlement_value,
        final_shares,
        usd_fee,
        usd_on_resolution,
        usd_invested,
        usd_realized,
        usd_on_resolution - usd_invested + usd_realized as pnl,
        usd_on_resolution - usd_invested + usd_realized - usd_fee as pnl_post_fee
    from positions

)

select * from final