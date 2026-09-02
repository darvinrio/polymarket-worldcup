{{ config(materialized='table') }}

with positions as (

    select * from {{ ref('int_positions_pnl') }}

),

wallet_pnl as (

    select
        trader,
        sum(pnl) as pnl,
        sum(pnl_post_fee) as pnl_post_fee,
        count(*) as position_count
    from positions
    group by 1

),

signed as (

    select
        *,
        case
            when pnl_post_fee = 0 then 1.0
            else sign(pnl_post_fee)
        end as pnl_post_fee_sign,
        case
            when pnl_post_fee between -1 and 1 then 0.0
            else log10(abs(pnl_post_fee))
        end as pnl_post_fee_unsigned_log10
    from wallet_pnl

),

logged as (

    select
        *,
        floor(pnl_post_fee_unsigned_log10) * pnl_post_fee_sign as pnl_post_fee_signed_log10
    from signed

),

raw_buckets as (

    select
        *,
        case
            when pnl_post_fee_signed_log10 = 0 then -10.0
            else pow(10, abs(pnl_post_fee_signed_log10)) * pnl_post_fee_sign
        end as pnl_post_fee_raw_bucket_low,
        case
            when pnl_post_fee_signed_log10 = 0 then 10.0
            else pow(10, abs(pnl_post_fee_signed_log10) + 1) * pnl_post_fee_sign
        end as pnl_post_fee_raw_bucket_high
    from logged

),

bucketed as (

    select
        trader,
        pnl,
        pnl_post_fee,
        position_count,
        pnl_post_fee_sign,
        pnl_post_fee_signed_log10,
        least(pnl_post_fee_raw_bucket_low, pnl_post_fee_raw_bucket_high) as pnl_post_fee_bucket_low,
        greatest(pnl_post_fee_raw_bucket_low, pnl_post_fee_raw_bucket_high) as pnl_post_fee_bucket_high,
        case
            when greatest(pnl_post_fee_raw_bucket_low, pnl_post_fee_raw_bucket_high) < -100 then 'Significant Loss ($-100+)'
            when greatest(pnl_post_fee_raw_bucket_low, pnl_post_fee_raw_bucket_high) < 0 then 'Small Loss ($-100 to $0)'
            when greatest(pnl_post_fee_raw_bucket_low, pnl_post_fee_raw_bucket_high) < 100 then 'Small Gain ($0 to $100)'
            else 'Positive ($100+)'
        end as pie_bucket
    from raw_buckets

)

select * from bucketed
where pnl_post_fee is not null