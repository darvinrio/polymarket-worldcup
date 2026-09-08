{{ config(severity='error') }}

with duplicates as (

    select
        token_id,
        pnl_post_fee_bucket_low,
        pnl_post_fee_bucket_high,
        count(*) as n_records
    from {{ ref('fct__token__trader_pnl_buckets') }}
    group by 1, 2, 3
    having count(*) > 1

)

select * from duplicates
