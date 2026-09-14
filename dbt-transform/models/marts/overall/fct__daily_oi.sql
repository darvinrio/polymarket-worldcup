{{ config(materialized='table') }}

with oi_events as (

    select
        metric_date,
        shares_delta as oi_delta
    from {{ ref('stg__wc_events') }}
    where trade_type in (
        'merge',
        'split',
        'clob__buy__split',
        'clob__sell__merge',
        'convert_from_no',
        'convert_to_yes'
    )

),

daily as (

    select
        metric_date,
        sum(oi_delta) as oi_delta
    from oi_events
    group by 1

),

final as (

    select
        metric_date,
        sum(oi_delta) over (
            order by metric_date
        ) as oi
    from daily

)

select * from final
order by metric_date
