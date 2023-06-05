# ADR 005 — Analytics Package Rewrite

**Date:** 2023-08-22  
**Status:** Accepted  
**Author:** Kira Halvorsen

## Context

By mid-2023, the analytics and reporting logic had grown into a tangle of inline SQL scattered across the API routes and reporting endpoints. This caused several problems:

- The dashboard's "average duration" and the v1 report's "average duration" used different time baselines (startedAt vs createdAt), causing visible discrepancies
- Adding new metrics required SQL changes in multiple places
- No unit tests existed for the calculations
- Timezone handling was inconsistent — some queries used UTC, others used server local time

## Decision

Extract analytics into a dedicated `@conduit/analytics` package containing:
- `AnalyticsEngine` — orchestrates computation
- `MetricsAggregator` — aggregates counts, rates, and percentiles
- `ThroughputCalculator` — daily/hourly throughput bucketing
- `LatencyTracker` — P50/P95/P99 computation
- `FailureRateAnalyzer` — rolling failure rate windows

The v1 API endpoint (`/api/v1/metrics`) will **not** be migrated to use AnalyticsEngine, as per ADR-004's freeze constraint. It retains the legacy SQL calculation for backward compat. This means:

- v1 `avgDurationMs` = `completedAt - createdAt` (includes queue wait time)
- v2 `avgDurationMs` = `completedAt - startedAt` (execution time only)

This discrepancy is **intentional and documented**. Customers using v1 metrics should expect longer reported durations than v2.

## Consequences

**Positive:**
- Analytics logic is testable in isolation with mock data
- Consistent UTC bucketing across all new calculations
- P95/P99 latency now available in dashboards

**Negative:**
- The duration discrepancy between v1 and v2 will persist until v1 is sunset
- Two code paths must be maintained

## Implementation Notes

See `packages/analytics/src/AnalyticsEngine.ts` and the `computeLegacyAvgDurationMs` method for the v1-compatible calculation.
