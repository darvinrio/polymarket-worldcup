select *
from {{ source('raw', 'wc_events') }}
limit 10
