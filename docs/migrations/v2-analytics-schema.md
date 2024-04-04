# Analytics v2 schema migration notes

Migrated execution metrics from v1 flat counters to v2 rollup tables in Q1 2024.

## What changed

- `Metric` rows now use `recordedAt` in UTC; dashboards must not assume local timezone buckets.
- Historical backfill script: `scripts/backfill-execution-metrics.ts`.

## Rollback

Restore `analytics` package tag `v1.4.2` and re-run seed metrics job. No automatic down migration.
