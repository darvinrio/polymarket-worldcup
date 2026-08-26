import os
from pathlib import Path

import duckdb

os.makedirs("partitioned/wc_events", exist_ok=True)

sql = Path("sql/partition.sql").read_text()
con = duckdb.connect()
con.execute(sql)
