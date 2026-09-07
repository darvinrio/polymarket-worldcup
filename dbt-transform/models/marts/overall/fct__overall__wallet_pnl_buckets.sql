{{ config(materialized='view') }}

with bucketed as (

    select
        pnl_post_fee,
        {{ signed_bucket('pnl_post_fee', 'pnl_post_fee') }}
    from {{ ref('int__wallet__summary') }}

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
        round(100.0 * trader_count / (select count(*) from {{ ref('int__wallet__summary') }}), 1) as trader_pct,
        pnl_post_fee_sum
    from buckets

)

select * from final