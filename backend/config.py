"""
Configuration for the Polymarket Explorer backend.
"""

from pathlib import Path

_BACKEND_DIR = Path(__file__).resolve().parent

DB_PATH = str(_BACKEND_DIR.parent / "data" / "dbt_export" / "warehouse.duckdb")
