# ADR 004 — V1 API Freeze

**Date:** 2023-01-10  
**Status:** Accepted  
**Author:** Kira Halvorsen

## Context

Several enterprise customers built integrations against the v1 REST API in 2021-2022. These integrations depend on specific response shapes (flat arrays, specific field names) that differ from our cleaner v2 design.

By late 2022, we had accumulated significant technical debt in v1: the metrics endpoint uses raw SQL rather than `AnalyticsEngine`, the workflow listing returns all fields without pagination, and some response fields are inconsistently named.

Fixing these would break existing integrations.

## Decision

**Freeze the v1 API as of 2023-01.** Specifically:

1. No new endpoints will be added to `/api/v1/`
2. **Response formats must not change** — this is a hard constraint
3. Bug fixes in v1 are allowed only if they do not alter response shape
4. v1 will continue to receive security patches
5. All new features go to `/api/v2/` only
6. v1 deprecation will be announced with 12 months notice

The v1 metrics endpoint will continue to use the legacy SQL calculation (completedAt - createdAt for duration) to maintain parity with existing customer dashboards, even though v2 uses the more accurate AnalyticsEngine.

## Consequences

**Positive:**
- Customers with v1 integrations can continue without code changes
- Clear separation: v1 = stable/frozen, v2 = evolving
- Reduces pressure to maintain backward compat in v2

**Negative:**
- Maintaining two API implementations in perpetuity until v1 is sunset
- The v1 metrics duration calculation (createdAt-based) will permanently diverge from v2's calculation — see ADR-005

## Notes

See `apps/api/src/routes/v1/index.ts` for the frozen v1 implementation.
