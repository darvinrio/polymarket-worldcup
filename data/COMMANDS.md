# Commands

Operational commands for the World Cup datasets. Replace `<ACCOUNT_ID>`,
`<ACCESS_KEY_ID>` and `<SECRET_ACCESS_KEY>` with your own values; never commit
real credentials.

Cloud layout (R2, private bucket `polymarket-explorer`, S3-compatible):

```
s3://polymarket-explorer/wc_events/year=YYYY/month=MM/data_N.parquet
s3://polymarket-explorer/wc_markets/wc_markets.parquet
```

## Repartition locally

DuckDB 1.5.x cannot combine `FILE_SIZE_BYTES` with `PARTITION_BY`, so
`scripts/partition_parquet.py` issues one `COPY` per month into explicit hive
paths. Files roll at ~256MB (`data_0.parquet`, `data_1.parquet`, ...); large
months can overshoot the cap by up to one row group.

```sh
rm -rf partitioned/wc_events   # stale partitions are not removed automatically
mkdir -p partitioned/wc_events
uv run python scripts/partition_parquet.py
```

Expected: 14 monthly partitions, 29 files, 51,815,243 rows.

## R2 setup (one time)

1. Dashboard → R2 → create bucket `polymarket-explorer` (private).
2. R2 → Manage API Tokens → create token scoped to Object Read & Write on that
   bucket only.
3. Register the remote with rclone:

```sh
rclone config create r2 s3 \
    provider Cloudflare \
    access_key_id <ACCESS_KEY_ID> \
    secret_access_key <SECRET_ACCESS_KEY> \
    endpoint https://<ACCOUNT_ID>.r2.cloudflarestorage.com
```

## Upload

```sh
rclone copy partitioned/wc_events r2:polymarket-explorer/wc_events
rclone copyto raw/wc_markets.parquet r2:polymarket-explorer/wc_markets/wc_markets.parquet
```

## Verify remote

Row-count parity check via DuckDB over httpfs. Export credentials first:

```sh
export R2_ENDPOINT=https://<ACCOUNT_ID>.r2.cloudflarestorage.com
export R2_ACCESS_KEY_ID=<ACCESS_KEY_ID>
export R2_SECRET_ACCESS_KEY=<SECRET_ACCESS_KEY>
uv run python - <<'PY'
import os

import duckdb

con = duckdb.connect()
con.execute(
    f"""
    CREATE SECRET r2 (
        TYPE S3,
        KEY_ID '{os.environ['R2_ACCESS_KEY_ID']}',
        SECRET '{os.environ['R2_SECRET_ACCESS_KEY']}',
        ENDPOINT '{os.environ['R2_ENDPOINT'].removeprefix('https://')}'
    )
    """
)
events = con.execute(
    "SELECT count(*) FROM read_parquet('s3://polymarket-explorer/wc_events/**/*.parquet', hive_partitioning = true)"
).fetchone()[0]
markets = con.execute(
    "SELECT count(*) FROM read_parquet('s3://polymarket-explorer/wc_markets/wc_markets.parquet')"
).fetchone()[0]
assert events == 51_815_243, events
assert markets == 82_562, markets
print("remote verified:", events, "events /", markets, "markets")
PY
```
