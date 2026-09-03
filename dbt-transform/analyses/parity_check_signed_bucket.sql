with base as (

    select
        trader,
        pnl_post_fee,
        {{ signed_bucket('pnl_post_fee', 'pnl_post_fee') }},
        pnl_post_fee_bucket_low as stored_bucket_low,
        pnl_post_fee_bucket_high as stored_bucket_high,
        pie_bucket as stored_pie_bucket
    from {{ ref('int_wallet_pnl') }}

),

summary as (

    select
        pnl_post_fee_bucket_low,
        pnl_post_fee_bucket_high,
        pie_bucket,
        count(*) as trader_count,
        count_if(
            pnl_post_fee_bucket_low <> stored_bucket_low
            or pnl_post_fee_bucket_high <> stored_bucket_high
            or pie_bucket <> stored_pie_bucket
        ) as mismatches
    from base
    group by 1, 2, 3
    order by pnl_post_fee_bucket_low

)

select * from summary