{{ config(severity='error') }}

with duplicates as (

    select
        pnl_post_fee_bucket_low,
        pnl_post_fee_bucket_high,
        count(*) as n_records
    from {{ ref('fct__overall__wallet_pnl_buckets') }}
    group by 1, 2
    having count(*) > 1

)

select * from duplicates