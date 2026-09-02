{{ config(materialized='table') }}

with wallet_pnl as (

    select * from {{ ref('int_wallet_pnl') }}

),

buckets as (

    select
        pnl_post_fee_sign,
        pnl_post_fee_signed_log10,
        pnl_post_fee_bucket_low,
        pnl_post_fee_bucket_high,
        count(*) as trader_count,
        sum(pnl_post_fee) as pnl_post_fee_sum
    from wallet_pnl
    group by 1, 2, 3, 4

),

final as (

    select
        pnl_post_fee_sign,
        pnl_post_fee_signed_log10,
        pnl_post_fee_bucket_low,
        pnl_post_fee_bucket_high,
        trader_count,
        pnl_post_fee_sum
    from buckets

)

select * from final