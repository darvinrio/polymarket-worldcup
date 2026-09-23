{{ config(materialized='table') }}

with events as (

    select *
    from {{ ref('stg__wc_events') }}

),

daily as (

    select
        metric_date,
        -- all
        sum(shares_notional) as volume_notional,
        sum(usd) as volume_usd,
        -- clob
        sum(case
            when is_clob
            then shares_notional
            else 0
        end) as clob_volume_notional,
        sum(case
            when is_clob
            then usd
            else 0
        end) as clob_volume_usd,
        -- clob full order
        sum(case
            when trade_type = 'clob__buy__full_order'
            then shares_notional
            else 0
        end) as clob_full_order_buy_volume_notional,
        sum(case
            when trade_type = 'clob__buy__full_order'
            then usd
            else 0
        end) as clob_full_order_buy_volume_usd,
        sum(case
            when trade_type = 'clob__sell__full_order'
            then shares_notional
            else 0
        end) as clob_full_order_sell_volume_notional,
        sum(case
            when trade_type = 'clob__sell__full_order'
            then usd
            else 0
        end) as clob_full_order_sell_volume_usd,
        -- clob buy split
        sum(case
            when trade_type = 'clob__buy__split'
            then shares_notional
            else 0
        end) as clob_split_buy_volume_notional,
        sum(case
            when trade_type = 'clob__buy__split'
            then usd
            else 0
        end) as clob_split_buy_volume_usd,
        -- clob sell merge
        sum(case
            when trade_type = 'clob__sell__merge'
            then shares_notional
            else 0
        end) as clob_merge_sell_volume_notional,
        sum(case
            when trade_type = 'clob__sell__merge'
            then usd
            else 0
        end) as clob_merge_sell_volume_usd,
    from events
    group by 1

),

sums as (
    select *,
        clob_full_order_buy_volume_notional + clob_full_order_sell_volume_notional as clob_full_order_volume_notional,
        clob_full_order_buy_volume_usd + clob_full_order_sell_volume_usd as clob_full_order_volume_usd,

        clob_full_order_buy_volume_notional + clob_split_buy_volume_notional as clob_extended_buy_volume_notional,
        clob_full_order_buy_volume_usd + clob_split_buy_volume_usd as clob_extended_buy_volume_usd,
        clob_full_order_sell_volume_notional + clob_merge_sell_volume_notional as clob_extended_sell_volume_notional,
        clob_full_order_sell_volume_usd + clob_merge_sell_volume_usd as clob_extended_sell_volume_usd,

        clob_full_order_buy_volume_notional + clob_full_order_sell_volume_notional
            + clob_split_buy_volume_notional + clob_merge_sell_volume_notional as clob_extended_volume_notional,
        clob_full_order_buy_volume_usd + clob_full_order_sell_volume_usd
        + clob_split_buy_volume_usd + clob_merge_sell_volume_usd as clob_extended_volume_usd
    from daily
),

final as (
    select *,

    from sums
)

select
    metric_date,

    volume_notional,
    volume_usd,

    clob_volume_notional,
    clob_volume_usd,

    clob_full_order_buy_volume_notional,
    clob_full_order_buy_volume_usd,
    clob_full_order_sell_volume_notional,
    clob_full_order_sell_volume_usd,

    clob_full_order_volume_notional,
    clob_full_order_volume_usd,

    clob_split_buy_volume_notional,
    clob_split_buy_volume_usd,
    clob_merge_sell_volume_notional,
    clob_merge_sell_volume_usd,

    clob_extended_buy_volume_notional,
    clob_extended_buy_volume_usd,
    clob_extended_sell_volume_notional,
    clob_extended_sell_volume_usd,

    clob_extended_volume_notional,
    clob_extended_volume_usd
from final
