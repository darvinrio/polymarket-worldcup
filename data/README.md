# Data

Local and cloud copies of the raw data.
Use Local for analytics. Use Cloud only for production backend (if any).

## Local layout

- `raw/` — source-of-truth single-file parquet datasets
- `partitioned/` — hive-style monthly partitions of `raw/wc_events.parquet`
- `schema.py` — canonical schemas 
- `scripts/partition_parquet.py` — partitioning pipeline
- `COMMANDS.md` — operational commands (repartitioning, R2 setup, upload,
  verification)

## Available Datasets:

### Best of 2025

Contains data from all events and markets with `Best of 2025` tags.
Data ranges between `2025-10-01` and `2026-01-01`.
To filter for Google Search events, use `tags` column with `contains("Google Search")`.

- `best2025_events` 
  - `1044955` entries
  - doesnt have `usd_fee` column, so when using `EVENT_SCHEMA`, account for this
  - `526053` entries with `tags` containing `Google Search`
- `best2025_markets`
  - `1730` entries
  - `930` entries with `tags` containing `Google Search`

## World Cup

Contains data from all events and markets with `World Cup` tags.
Data ranges between `2025-06-09` and `2026-07-31`.
Cloud copy lives at `s3://polymarket-explorer` (see `COMMANDS.md`);
events are hive-partitioned by `year`/`month`.

- `worldcup_events`
  - `51815243` entries
  - local: `raw/wc_events.parquet`, partitioned under `partitioned/wc_events/`
  - remote: `s3://polymarket-explorer/wc_events/`
- `worldcup_markets`
  - `82562` entries
  - local: `raw/wc_markets.parquet`
  - remote: `s3://polymarket-explorer/wc_markets/wc_markets.parquet`


## Cloud (Cloudflare R2)

Private bucket `polymarket-explorer`:

```
s3://polymarket-explorer/wc_events/year=YYYY/month=MM/data_N.parquet
s3://polymarket-explorer/wc_markets/wc_markets.parquet
```

Read with hive partitioning, e.g.:

```python
pl.scan_parquet("s3://polymarket-explorer/wc_events/**/*.parquet", hive_partitioning=True)
```

See `COMMANDS.md` for credentials handling and verification queries.
