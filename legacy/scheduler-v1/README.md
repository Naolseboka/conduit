# Scheduler V1

Original cron-based scheduler from 2021. Replaced by `SchedulerEngine` in packages/scheduler in 2022.

Kept for reference only. Do not use in production.

## Limitations

- No distributed locking — multiple instances will double-fire schedules
- No timezone support — runs in server local time only
- Hardcoded 5-minute polling interval
- No retry on missed runs
- No dead-letter handling
- Single-process only

## Migration

See ADR-003 and packages/scheduler/src/SchedulerEngine.ts for the replacement.
