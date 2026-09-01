{{ config(materialized='table') }}

with user_pnl as (

    select * from {{ ref('int_user_pnl') }}

),

final as (

    select
        pie_bucket,
        count(*) as trader_count,
        sum(pnl_post_fee) as pnl_post_fee_sum
    from user_pnl
    group by 1

)

select * from final