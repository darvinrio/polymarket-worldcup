{{ config(materialized='view') }}

with bucketed as (

    select
        trader,
        pnl_post_fee,
        {{ signed_bucket('pnl_post_fee', 'pnl_post_fee') }}
    from {{ ref('int__positions__summary') }}

),

trader_totals as (

    select
        trader,
        count(*) as total_positions
    from bucketed
    group by 1

),

bands as (

    select
        trader,
        pie_bucket,
        count(*) as position_count,
        sum(pnl_post_fee) as pnl_post_fee_sum
    from bucketed
    group by 1, 2

),

final as (

    select
        b.trader,
        b.pie_bucket,
        b.position_count,
        round(100.0 * b.position_count / t.total_positions, 1) as position_pct,
        b.pnl_post_fee_sum
    from bands b
    inner join trader_totals t using (trader)

)

select * from final