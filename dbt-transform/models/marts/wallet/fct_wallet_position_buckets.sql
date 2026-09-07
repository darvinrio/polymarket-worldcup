{{ config(materialized='view') }}

with bucketed as (

    select
        trader,
        pnl_post_fee_bucket_low,
        pnl_post_fee_bucket_high,
        pnl_post_fee
    from {{ ref('int_wallet_positions_bucketed') }}

),

trader_totals as (

    select
        trader,
        count(*) as total_positions
    from bucketed
    group by 1

),

buckets as (

    select
        trader,
        pnl_post_fee_bucket_low,
        pnl_post_fee_bucket_high,
        count(*) as position_count,
        sum(pnl_post_fee) as pnl_post_fee_sum
    from bucketed
    group by 1, 2, 3

),

final as (

    select
        b.trader,
        b.pnl_post_fee_bucket_low,
        b.pnl_post_fee_bucket_high,
        b.position_count,
        round(100.0 * b.position_count / t.total_positions, 1) as position_pct,
        b.pnl_post_fee_sum
    from buckets b
    inner join trader_totals t using (trader)

)

select * from final