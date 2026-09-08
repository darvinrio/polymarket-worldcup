{{ config(materialized='view') }}

with positions as (

    select * from {{ ref('int__positions__summary') }}

),

markets as (

    select
        token_id,
        question,
        condition_id,
        token_outcome,
        final_outcome
    from {{ ref('stg__wc_markets') }}

),

enriched as (

    select
        p.*,
        m.question,
        m.condition_id,
        m.token_outcome,
        m.final_outcome
    from positions p
    left join markets m using (token_id)

)

select * from enriched