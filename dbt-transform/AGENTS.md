# DBT Transform

DBT + DuckDB

## Context
- Raw data is locally stored in `../data/raw/` and `../data/partitioned/`
- Output data is stored in `../data/dbt_export/`

## Tooling

- **uv** — project and environment management. Run all code and tools via `uv run`, i.e `uv run dbt run`

## Pre-requisites

- Run `uv run dbt debug` to verify it works before any session
- Run `uv run dbt config` to check SQL errors before `uv run dbt run`

## SQL Standards

- Use `ref()` and `source()`, no hardcoding tables
- Use positional group by, `GROUP BY 1, 2`

## DBT Standards

- Aggregations are materialized as tables
- Computations/derivations are views
- Maintain clear `sources.yml` and `schema.yml`
- Every mart must have unique key and not null checks
