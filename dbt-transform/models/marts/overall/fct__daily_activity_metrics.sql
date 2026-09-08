{{ config(materialized='table') }}

with events as (

    select *
    from {{ ref('stg__wc_events') }}

),

daily as (

    select
        metric_date,
        count(distinct trader) as dau,
        sum(shares_notional) as volume_shares_notional,
        sum(usd) as volume_usd,
        count(distinct case when is_clob then trader end) as clob_dau,
        sum(case when is_clob then shares_notional else 0 end) as clob_volume_shares_notional,
        sum(case when is_clob then usd else 0 end) as clob_volume_usd
    from events
    group by 1

),

trader_first_seen as (

    select
        trader,
        min(metric_date) as first_date,
        min(case when is_clob then metric_date end) as first_date_clob
    from events
    group by 1

),

new_users_all as (

    select
        first_date as metric_date,
        count(*) as new_users
    from trader_first_seen
    group by 1

),

new_users_clob as (

    select
        first_date_clob as metric_date,
        count(*) as clob_new_users
    from trader_first_seen
    where first_date_clob is not null
    group by 1

),

new_users_by_day as (

    select
        metric_date,
        sum(new_users) as new_users,
        sum(clob_new_users) as clob_new_users
    from (
        select metric_date, new_users, 0 as clob_new_users
        from new_users_all
        union all
        select metric_date, 0 as new_users, clob_new_users
        from new_users_clob
    )
    group by 1

),

final as (

    select
        d.metric_date,
        d.dau,
        coalesce(n.new_users, 0) as new_users,
        d.dau - coalesce(n.new_users, 0) as returning_users,
        cast(sum(coalesce(n.new_users, 0)) over (order by d.metric_date) as bigint) as total_users,
        d.volume_shares_notional,
        d.volume_usd,
        d.clob_dau,
        coalesce(n.clob_new_users, 0) as clob_new_users,
        d.clob_dau - coalesce(n.clob_new_users, 0) as clob_returning_users,
        cast(sum(coalesce(n.clob_new_users, 0)) over (order by d.metric_date) as bigint) as clob_total_users,
        d.clob_volume_shares_notional,
        d.clob_volume_usd
    from daily d
    left join new_users_by_day n using (metric_date)

)

select * from final
