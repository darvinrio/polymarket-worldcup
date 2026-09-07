# DBT Transform

DBT + DuckDB

## Context
- Raw data is locally stored in `../data/raw/` and `../data/partitioned/`
- Output data is stored in `../data/dbt_export/`

### Long Horizon Task

- Decide whether the task can be one off or a long horizon task, unless explicitly stated otherwise
- Store the plan within a detailed spec that goes into `spec/`
- Name spec as `xxx-what-we-doing.md`
- Execute the spec plan section by section, why asking the human to review and commit
- The spec must have:
  - The overall task
  - The adjacent tasks
  - TODO list - commit reference post human commits (todo auto updates commit hash when asked to continue with next task)
    - Every task ends in a human verifiable state: a page, a route. no blind dependancy for later
    - Function before theme - wire data, route, behaviour first, add theme next - plain page better than broken page
    - Each new integration is a new step - debug one new dependency at a time - especially when too many new parts are involved
    - Each todo has a human reviewer criterion
  - Zero Code
  - Any key constants or config values (colors, endpoints)
- Do not progress past a task without explicit permission from the human (this includes spec generation and saving too)
- Only the Human can commit code


## Tooling

- **uv** — project and environment management. Run all code and tools via `uv run`, i.e `uv run dbt run`

## Pre-requisites

- Run `uv run dbt debug` to verify it works before any session
- Run `uv run dbt parse` to check SQL errors before `uv run dbt run`

## SQL Standards

- Use `ref()` and `source()`, no hardcoding tables
- Use positional group by, `GROUP BY 1, 2`
- Follow `layer__domain__table` naming convention

## DBT Standards

- Aggregations are materialized as tables
- Computations/derivations are views
- Maintain clear `sources.yml` and `schema.yml`
- Every mart must have unique key and not null checks
