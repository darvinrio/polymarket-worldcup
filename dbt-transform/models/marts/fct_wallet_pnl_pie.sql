{{ config(materialized='table') }}

with wallet_pnl as (

    select * from {{ ref('int_wallet_pnl') }}

),

final as (

    select
        pie_bucket,
        count(*) as trader_count,
        sum(pnl_post_fee) as pnl_post_fee_sum
    from wallet_pnl
    group by 1

)

select * from final