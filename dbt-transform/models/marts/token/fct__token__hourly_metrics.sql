{{ config(materialized='table') }}

with events as (

    select
        token_id,
        trader,
        block_time,
        shares_notional,
        usd
    from {{ ref('stg__wc_events') }}

),

hourly as (

    select
        token_id,
        time_bucket(interval 1 hour, block_time) as bucket_start,
        count(distinct trader) as active_traders,
        sum(shares_notional) as volume_shares_notional,
        sum(usd) as volume_usd
    from events
    group by 1, 2

),

trader_first_seen as (

    select
        token_id,
        trader,
        time_bucket(interval 1 hour, min(block_time)) as first_bucket_start
    from events
    group by 1, 2

),

new_traders as (

    select
        token_id,
        first_bucket_start as bucket_start,
        count(*) as new_traders
    from trader_first_seen
    group by 1, 2

),

final as (

    select
        h.token_id,
        h.bucket_start,
        h.active_traders,
        coalesce(n.new_traders, 0) as new_traders,
        h.volume_shares_notional,
        h.volume_usd
    from hourly h
    left join new_traders n using (token_id, bucket_start)

)

select * from final
order by token_id
