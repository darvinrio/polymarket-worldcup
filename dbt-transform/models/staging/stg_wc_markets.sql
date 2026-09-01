select
    token_id,
    settlement_value
from {{ source('raw', 'wc_markets') }}