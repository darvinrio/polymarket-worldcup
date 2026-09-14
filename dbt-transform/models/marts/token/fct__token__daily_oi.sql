{{ config(materialized='table') }}

with oi_events as (

    select
        token_id,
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
        token_id,
        metric_date,
        sum(oi_delta) as oi_delta
    from oi_events
    group by 1, 2

),

final as (

    select
        token_id,
        metric_date,
        sum(oi_delta) over (
            partition by token_id
            order by metric_date
        ) as oi
    from daily

)

select * from final
order by token_id
