{{ config(severity='error') }}

with duplicates as (

    select
        token_id,
        pie_bucket,
        count(*) as n_records
    from {{ ref('fct__token__trader_pnl_pie') }}
    group by 1, 2
    having count(*) > 1

)

select * from duplicates
