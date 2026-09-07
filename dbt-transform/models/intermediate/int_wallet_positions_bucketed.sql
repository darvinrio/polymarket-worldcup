{{ config(materialized='view') }}

with positions as (

    select * from {{ ref('int_positions_pnl') }}

),

bucketed as (

    select
        position_key,
        trader,
        token_id,
        settlement_value,
        final_shares,
        usd_fee,
        usd_on_resolution,
        usd_invested,
        usd_realized,
        pnl,
        pnl_post_fee,
        {{ signed_bucket('pnl_post_fee', 'pnl_post_fee') }}
    from positions

)

select * from bucketed