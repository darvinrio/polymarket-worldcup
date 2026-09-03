{{ config(materialized='view') }}

with wallet_pnl as (

    select * from {{ ref('int_wallet_pnl') }}

),

bucketed as (

    select
        trader,
        pnl,
        pnl_post_fee,
        position_count,
        {{ signed_bucket('pnl_post_fee', 'pnl_post_fee') }}
    from wallet_pnl

)

select * from bucketed