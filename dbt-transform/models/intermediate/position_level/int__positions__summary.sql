{{ config(materialized='table') }}

with events as (

    select *
    from {{ ref('stg__wc_events') }}

),

markets as (

    select *
    from {{ ref('stg__wc_markets') }}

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
        sum(e.usd_realized) as usd_realized,
        
        count(case when e.fill_category = 'buy_market' then 1 end) as buy_market_fills,
        count(case when e.fill_category = 'sell_market' then 1 end) as sell_market_fills,
        count(case when e.fill_category = 'buy_limit' then 1 end) as buy_limit_fills,
        count(case when e.fill_category = 'sell_limit' then 1 end) as sell_limit_fills,

        sum(case when e.fill_category = 'buy_market' then e.usd end) as buy_market_fills_usd,
        sum(case when e.fill_category = 'sell_market' then e.usd end) as sell_market_fills_usd,
        sum(case when e.fill_category = 'buy_limit' then e.usd end) as buy_limit_fills_usd,
        sum(case when e.fill_category = 'sell_limit' then e.usd end) as sell_limit_fills_usd,

        count(distinct case when e.fill_category = 'split' then e.tx_hash end) as split_count,
        count(distinct case when e.fill_category = 'merge' then e.tx_hash end) as merge_count,
        count(distinct case when e.fill_category = 'convert' then e.tx_hash end) as convert_count,
        count(distinct case when e.fill_category = 'transfer' then e.tx_hash end) as transfer_count,

        sum(case when e.fill_category = 'split' then e.usd end) as split_count_usd,
        sum(case when e.fill_category = 'merge' then e.usd end) as merge_count_usd,
        sum(case when e.fill_category = 'convert' then e.usd end) as convert_count_usd,
        sum(case when e.fill_category = 'transfer' then e.usd end) as transfer_count_usd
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
        buy_market_fills,
        sell_market_fills,
        buy_limit_fills,
        sell_limit_fills,
        buy_market_fills_usd,
        sell_market_fills_usd,
        buy_limit_fills_usd,
        sell_limit_fills_usd,
        split_count,
        merge_count,
        convert_count,
        transfer_count,
        split_count_usd,
        merge_count_usd,
        convert_count_usd,
        transfer_count_usd,
        usd_on_resolution - usd_invested + usd_realized as pnl,
        usd_on_resolution - usd_invested + usd_realized - usd_fee as pnl_post_fee
    from positions

)

select * from final
order by trader