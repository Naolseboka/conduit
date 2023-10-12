# ADR 006 — Redis Caching

**Date:** 2024-01-08  
**Status:** Accepted  
**Author:** Kira Halvorsen

## Context

As org counts grew through 2023, we observed that certain hot paths were hitting PostgreSQL for the same data repeatedly:

- Workflow definitions: every job dispatch reads the workflow's stepDefinitions
- Schedule configs: the scheduler reads all active schedules on every tick
- Organization plan lookups: API key validation reads org plan on every request

This generated unnecessary load on the primary database and increased API latency by 40-80ms on cached-eligible queries.

## Decision

Add Redis as an **application-level cache** for workflow definitions and schedule configs:

- **Workflow definitions**: cached at key `cache:workflow:{orgId}:{workflowId}`, TTL 5 minutes
- **Schedule configs**: cached at key `cache:schedules:{orgId}`, TTL 5 minutes
- **Organization data**: cached at key `cache:org:{orgId}`, TTL 10 minutes
- All cache keys are **org-scoped** to prevent cross-tenant data leakage

Cache invalidation is triggered on:
- Workflow publish (new version)
- Schedule create/update/delete
- Organization plan change

## Consequences

**Positive:**
- API p95 latency for workflow dispatch dropped from ~180ms to ~35ms
- Database read load reduced by ~60% during peak hours
- Redis was already present for BullMQ (ADR-002), so no new infrastructure

**Negative:**
- Cache invalidation is best-effort — if the invalidation call fails, stale data can persist for up to 5 minutes
- Deployments that change schema may require cache flush (`redis-cli FLUSHDB`) if TTL doesn't clear fast enough
- Added complexity: cache misses must gracefully fall back to DB reads

## Notes

The 5-minute TTL was chosen as a balance between freshness and hit rate. See TASK-016 for a known issue where workflow publish doesn't always invalidate the cache before the first execution is dispatched.
