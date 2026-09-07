{{ config(materialized='view') }}

select
    token_id,
    time_bucket(interval 5 minute, block_time) as bucket_start,
    arg_min(price, block_time) as open,
    max(price) as high,
    min(price) as low,
    arg_max(price, block_time) as close,
    count(*) as n_entries
from {{ ref('int__clob_prices') }}
group by 1, 2
