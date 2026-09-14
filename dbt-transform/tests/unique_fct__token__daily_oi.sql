{{ config(severity='error') }}

with duplicates as (

    select
        token_id,
        metric_date,
        count(*) as n_records
    from {{ ref('fct__token__daily_oi') }}
    group by 1, 2
    having count(*) > 1

)

select * from duplicates
