# Schema

Locally stored Parquet Datasets. 
Refer `schema.py` for schema.
Bulk Files are stored in `raw/`. 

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
Data ranges between `2025-06-01` and `2026-01-01`.

- `worldcup_events`
  - `51815243` entries
- `worldcup_markets`
  - `82562` entries
