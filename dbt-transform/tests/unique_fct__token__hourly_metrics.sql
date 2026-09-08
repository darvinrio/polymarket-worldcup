{{ config(severity='error') }}

with duplicates as (

    select
        token_id,
        bucket_start,
        count(*) as n_records
    from {{ ref('fct__token__hourly_metrics') }}
    group by 1, 2
    having count(*) > 1

)

select * from duplicates
