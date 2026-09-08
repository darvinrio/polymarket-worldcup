{{ config(materialized='view') }}

select
    trader,
    token_id,
    pnl,
    pnl_post_fee
from {{ ref('int__positions__summary') }}
