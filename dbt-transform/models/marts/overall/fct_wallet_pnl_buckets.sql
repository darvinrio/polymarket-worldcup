{{ config(materialized='view') }}

with bucketed as (

    select * from {{ ref('int_wallet_pnl_bucketed') }}

),

buckets as (

    select
        pnl_post_fee_bucket_low,
        pnl_post_fee_bucket_high,
        count(*) as trader_count,
        sum(pnl_post_fee) as pnl_post_fee_sum
    from bucketed
    group by 1, 2

),

final as (

    select
        pnl_post_fee_bucket_low,
        pnl_post_fee_bucket_high,
        trader_count,
        round(100.0 * trader_count / (select count(*) from {{ ref('int_wallet_pnl') }}), 1) as trader_pct,
        pnl_post_fee_sum
    from buckets

)

select * from final