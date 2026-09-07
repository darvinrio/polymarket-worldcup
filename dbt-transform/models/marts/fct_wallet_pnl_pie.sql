{{ config(materialized='view') }}

with bucketed as (

    select * from {{ ref('int_wallet_pnl_bucketed') }}

),

final as (

    select
        pie_bucket,
        count(*) as trader_count,
        round(100.0 * count(*) / (select count(*) from {{ ref('int_wallet_pnl') }}), 1) as trader_pct,
        sum(pnl_post_fee) as pnl_post_fee_sum
    from bucketed
    group by 1

)

select * from final