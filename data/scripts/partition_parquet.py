"""Repartition raw/wc_events.parquet into hive-style monthly partitions.

DuckDB 1.5.x cannot combine FILE_SIZE_BYTES with PARTITION_BY, so each month
is written with its own COPY statement targeting an explicit hive path.
"""

from pathlib import Path

import duckdb

RAW_PATH = "raw/wc_events.parquet"
OUT_DIR = Path("partitioned/wc_events")
FILE_SIZE_BYTES = "256MB"


def month_bounds(year: int, month: int) -> tuple[str, str]:
    start = f"TIMESTAMP '{year}-{month:02d}-01'"
    if month == 12:
        end = f"TIMESTAMP '{year + 1}-01-01'"
    else:
        end = f"TIMESTAMP '{year}-{month + 1:02d}-01'"
    return start, end


def main() -> None:
    con = duckdb.connect()

    months: list[tuple[int, int]] = con.execute(
        f"""
        SELECT DISTINCT year(block_time) AS y, month(block_time) AS m
        FROM read_parquet('{RAW_PATH}')
        ORDER BY y, m
        """
    ).fetchall()

    for year, month in months:
        # With FILE_SIZE_BYTES the TO target acts as a directory; DuckDB
        # generates data_0.parquet .. data_N.parquet inside it.
        partition_dir = OUT_DIR / f"year={year}" / f"month={month:02d}"
        partition_dir.mkdir(parents=True, exist_ok=True)
        target = partition_dir.as_posix()

        start_bound, end_bound = month_bounds(year, month)
        print(f"writing {target}")
        con.execute(
            f"""
            COPY (
                SELECT *
                FROM read_parquet('{RAW_PATH}')
                WHERE block_time >= {start_bound} AND block_time < {end_bound}
                ORDER BY block_number, evt_index, batch_evt_index, token_index
            ) TO '{target}'
            (
                FORMAT PARQUET,
                FILE_SIZE_BYTES '{FILE_SIZE_BYTES}',
                OVERWRITE_OR_IGNORE true
            )
            """
        )

    total: int = con.execute(
        f"SELECT count(*) FROM read_parquet('{OUT_DIR.as_posix()}/**/*.parquet', hive_partitioning = true)"
    ).fetchone()[0]  # type: ignore[index]
    print(f"partitioned rows: {total}")


if __name__ == "__main__":
    main()
