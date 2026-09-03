{{ config(materialized='table') }}

with positions as (

    select * from {{ ref('int_positions_pnl') }}

),

final as (

    select
        trader,
        sum(pnl) as pnl,
        sum(pnl_post_fee) as pnl_post_fee,
        count(*) as position_count
    from positions
    group by 1

)

select * from final
where pnl_post_fee is not null