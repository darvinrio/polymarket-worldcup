{{ config(materialized='view') }}

with bucketed as (

    select
        token_id,
        pnl_post_fee,
        {{ signed_bucket('pnl_post_fee', 'pnl_post_fee') }}
    from {{ ref('int__positions__summary') }}

),

token_totals as (

    select
        token_id,
        count(*) as total_traders
    from bucketed
    group by 1

),

bands as (

    select
        token_id,
        pie_bucket,
        count(*) as trader_count,
        sum(pnl_post_fee) as pnl_post_fee_sum
    from bucketed
    group by 1, 2

),

final as (

    select
        b.token_id,
        b.pie_bucket,
        b.trader_count,
        round(100.0 * b.trader_count / t.total_traders, 1) as trader_pct,
        b.pnl_post_fee_sum
    from bands b
    inner join token_totals t using (token_id)

)

select * from final
