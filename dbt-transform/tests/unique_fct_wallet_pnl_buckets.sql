{{ config(severity='error') }}

with duplicates as (

    select
        pnl_post_fee_sign,
        pnl_post_fee_signed_log10,
        count(*) as n_records
    from {{ ref('fct_wallet_pnl_buckets') }}
    group by 1, 2
    having count(*) > 1

)

select * from duplicates