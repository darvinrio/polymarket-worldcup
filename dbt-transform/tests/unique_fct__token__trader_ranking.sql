{{ config(severity='error') }}

with duplicates as (

    select
        trader,
        token_id,
        count(*) as n_records
    from {{ ref('fct__token__trader_ranking') }}
    group by 1, 2
    having count(*) > 1

)

select * from duplicates
