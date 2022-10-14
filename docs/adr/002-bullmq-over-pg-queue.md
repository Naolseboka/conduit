# ADR 002 — BullMQ Over pg-queue

**Date:** 2022-03-07  
**Status:** Accepted  
**Author:** Kira Halvorsen

## Context

During the v0.3 worker pool rollout, the original job queue backed by PostgreSQL (using advisory locks and a polling SELECT FOR UPDATE SKIP LOCKED pattern) was showing bottlenecks:

- Polling at 500ms intervals even when the queue was empty wasted DB connections
- Under load (>200 concurrent jobs), lock contention caused queue latency to spike above 2s
- No built-in priority support — high-priority jobs waited behind long backlog
- Dead-letter visibility required custom tooling

We evaluated BullMQ (Redis-backed) as a replacement.

## Decision

Migrate job queueing to **BullMQ** using Redis as the backing store.

Key reasons:
- **Pub/sub notifications**: Workers are notified immediately when a job is available, eliminating polling overhead
- **Backpressure**: BullMQ's worker concurrency setting naturally limits how many jobs a single worker pulls
- **Priority queues**: First-class `priority` option on job insertion
- **Dead-letter queue**: BullMQ's failed job retention makes DLQ inspection straightforward
- **Observability**: Job state (waiting, active, completed, failed) queryable without custom SQL

Redis was already planned as a caching layer (ADR-006), so adding BullMQ didn't introduce a new infrastructure dependency.

## Alternatives Considered

- **pg-boss**: PostgreSQL-native, would avoid Redis. Rejected because it still uses polling and we wanted real-time queue notifications.
- **RabbitMQ**: More robust for multi-broker scenarios, but operational overhead is significant for our team size.

## Consequences

**Positive:**
- Queue latency dropped from ~800ms average to <50ms under identical load
- Eliminates 200+ unnecessary SELECT queries per second
- Worker utilization improved from ~60% to ~90%

**Negative:**
- Redis becomes a required infrastructure dependency
- Redis data is not durable by default — jobs can be lost on Redis restart without AOF/RDB config
- BullMQ's worker lifecycle differs from our pg-queue abstraction — required a rewrite of WorkerPool

## Migration

pg-queue was removed in v0.3.0. The `packages/queue` package now wraps BullMQ exclusively.
