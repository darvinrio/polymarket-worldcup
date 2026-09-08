{{ config(materialized='view') }}

with bucketed as (

    select
        pnl_post_fee,
        {{ signed_bucket('pnl_post_fee', 'pnl_post_fee') }}
    from {{ ref('int__wallet__summary') }}

),

final as (

    select
        pie_bucket,
        count(*) as trader_count,
        round(100.0 * count(*) / (select count(*) from {{ ref('int__wallet__summary') }}), 1) as trader_pct,
        sum(pnl_post_fee) as pnl_post_fee_sum
    from bucketed
    group by 1

)

select * from final