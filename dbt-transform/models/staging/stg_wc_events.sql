with trade_type_map as (

    select * from {{ ref('trade_type_map') }}

),

final as (

    select
        e.block_time,
        cast(e.block_time as date) as metric_date,
        e.block_number,
        e.evt_index,
        e.tx_hash,
        e.token_id,
        e.trader,
        e.trade_type,
        e.usd,
        e.shares_delta,
        e.usd_fee,
        e.usd_invested,
        e.usd_realized,
        abs(e.shares_delta) as shares_notional,
        starts_with(e.trade_type, 'clob__') as is_clob,
        coalesce(t.category, 'other') as fill_category
    from {{ source('raw', 'wc_events') }} e
    left join trade_type_map t using (trade_type)

)

select * from final
order by trader
