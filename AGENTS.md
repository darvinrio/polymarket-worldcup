# AGENTS.md

Monorepo:
- `analytics/` - ad-hoc analytics (uv/Python)
- `data/` - local parquet files
- `dbt-transform/` - dbt transformations
- `backend/` - Litestar backend
- `frontend/` - Astro frontend

Requirements:

- use `scratch/` instead of `tmp/`. clear `scratch/` before use.

Retrospective:
- Upon completion confirmation from the user, review and offer feedback on user input, better framing that would have made the task easier.
- When you hit a small friction while working-a tool call that missed and had to be retried, a confusing or undocumented setup step, a flaky command, a stale cache, a misleading error, a non-obvious gotcha-log it to `PAPERCUTS.md`. One or two sentences: what you were doing what got in the way (a guess at the cause/fix is a bonus). Do this proactively, in the moment, even though none of these are blocking-logged together they show where the repo needs sanding down. This is distinct from LOG.md (what you accomplished) and from Linear issues (real bugs / tracked work).
