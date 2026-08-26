COPY (
    SELECT *,
       EXTRACT(year FROM block_time) AS year,
       EXTRACT(month FROM block_time) AS month,
       EXTRACT(day FROM block_time) AS day
    FROM read_parquet('raw/wc_events.parquet')
    ORDER BY block_number, evt_index, batch_evt_index, token_index
)
TO 'partitioned/wc_events'
(
    FORMAT PARQUET,
    PARTITION_BY (year, month, day),
    FILE_SIZE_BYTES '128MB',
    OVERWRITE_OR_IGNORE true
)
