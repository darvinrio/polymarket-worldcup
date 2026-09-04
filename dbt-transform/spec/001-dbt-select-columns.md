# 003 - dbt: all SELECT target lists must enumerate columns (no bare wildcard)

## Overall task

Add a sqlfluff-enforced rule and upgrade every dbt model so no SELECT target
list uses a bare `*` or a qualified wildcard (`t.*`). Both the final outer
SELECT and every inner CTE/derived-table SELECT list their target columns
explicitly, so downstream schema changes surface as intentional edits instead
of silently altering model output.

- Enforce with **sqlfluff rule `AM04` (ambiguous.column_count)**, scoped to
  the `models/` path only (rule targets models, not tests/analyses).
- Define the rule in a committed `.sqlfluff` config so it is checkable via
  `uv run sqlfluff lint models/`.
- Upgrade all models that currently use a wildcard to enumerate their columns,
  preserving column order/aliases so output is byte-identical.
- Verify data identity against the pre-change `warehouse.duckdb` rows.

## Adjacent tasks (explicitly out of scope)

- Not running a broader sqlfluff ruleset (capitalisation, layout, aliasing,
  references, etc.) — only `AM04` is enabled. Wire up the rest later if/when
  the repo adopts a full style guide.
- Not reordering columns, renaming aliases, or otherwise refactoring query
  logic. This is a purely mechanical expansion of `*` / `t.*` into explicit
  columns.
- Not retrofitting the existing `tests/` SQL (one file uses `select *` in a
  transitive-closure style CTE); tests are out of the lint scope.
- Not adding pre-commit/CI hooks; enforcement is via the documented lint
  command run by the human.

## Enforcement details

### Rule selection

`AM04` (ambiguous.column_count) flags any SELECT target wildcard — both bare
`select *` and qualified `select t.*`. Because the immediate goal is the one
rule (not a house style), default the config to `rules = AM04` **only**. If,
during todo 1, the human prefers to also hold `core` rules, weigh the noise of
~tens of pre-existing style violations against the value of the extra checks;
default remains AM04-only unless the human opts in.

### Config (`.sqlfluff`, new file)

- `dialect = duckdb`
- `templater = dbt` so `{{ ref() }}` / `{{ source() }}` / macros are resolved
- `[sqlfluff:templater:dbt] project_dir = .`
- `rules = AM04` (only)
- Run against the models path only: `uv run sqlfluff lint models/`

### Lint command

`uv run sqlfluff lint models/`

## Key constants / config values

- Dev deps to add to `pyproject.toml`: `sqlfluff`, `sqlfluff-templater-dbt`
- New config file: `dbt-transform/.sqlfluff`
- Export target / data source for identity check: `../data/dbt_export/warehouse.duckdb`
- Scratch dir for baselines: `scratch/` (repo convention; clear before use)
- Pre-req commands (AGENTS.md): `uv run dbt debug`, `uv run dbt parse`

## TODO list

Each task ends in a human-verifiable state. A commit hash is recorded after
each human commit. Do not proceed past a section without explicit permission.

### 1. Scaffold lint enforcement
- Add `sqlfluff` + `sqlfluff-templater-dbt` to dev dependencies.
- Add `.sqlfluff` with `duckdb` dialect, dbt templater, `rules = AM04`.
- **Human reviewer criterion:** `uv run sqlfluff lint models/` reports the
  wildcard violations in the current models (should fail, listing the ~16
  offending SELECTs), and a throwaway compliant `SELECT a, b FROM t` file
  lints clean.
- **Commit:**

### 2. Capture data baseline
- Before any model edits, export from `warehouse.duckdb` a per-model baseline:
  column names (in order) + row count + a lightweight checksum, written to
  `scratch/` (e.g. a DuckDB `SUMMARIZE`/`DESCRIBE` + `count(*)` per table).
- **Human reviewer criterion:** baseline files exist in `scratch/` with sane
  row counts (e.g. `fct_daily_metrics` ~hundreds of days, `int_*` in the
  100k–500k range).
- **Commit:**

### 3. Upgrade models to enumerate columns
- Expand every `*` / `t.*` in the 9 affected models to explicit columns,
  preserving order and aliases. Affected files:
  - `models/staging/stg_wc_events.sql` (2 wildcards)
  - `models/intermediate/int_positions_pnl.sql` (3)
  - `models/intermediate/int_positions_pnl_enriched.sql` (3 incl. `p.*`)
  - `models/intermediate/int_wallet_pnl.sql` (2)
  - `models/intermediate/int_wallet_pnl_bucketed.sql` (2)
  - `models/intermediate/int_wallet_positions_bucketed.sql` (2)
  - `models/marts/fct_daily_metrics.sql` (2)
  - `models/marts/fct_wallet_pnl_buckets.sql` (2)
  - `models/marts/fct_wallet_pnl_pie.sql` (2)
- `models/staging/stg_wc_markets.sql` already lists columns; no change.
- **Human reviewer criterion:** `uv run dbt parse` is clean; `uv run sqlfluff
  lint models/` passes with zero violations.
- **Commit:**

### 4. Verify data identity
- `uv run dbt run` (rebuilds `warehouse.duckdb`), then re-export per-model
  column order + row counts + checksums and diff against the `scratch/`
  baseline from todo 3.
- `uv run dbt test` passes.
- **Human reviewer criterion:** diff vs baseline is empty (identical column
  order, row counts, checksums); all data tests green.
- **Commit:**

### 5. Document the rule
- Add to `dbt-transform/AGENTS.md` under SQL Standards: "No `select *` or
  `t.*` — every SELECT target list enumerates its columns; enforced by
  sqlfluff `AM04` via `uv run sqlfluff lint models/`."
- Log any setup gotcha to `PAPERCUTS.md` per repo convention.
- **Human reviewer criterion:** convention documented; lint still green.
- **Commit:**

## Zero Code

This spec contains no implementation — only the enforcement shape, config
values, commands, and review criteria above. Implementation happens in the
todo sections.