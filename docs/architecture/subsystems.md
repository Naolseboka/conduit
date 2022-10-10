# Subsystem Reference

## packages/domain

Core domain entities and value objects. No external dependencies. All business rules live here.

- `Workflow` — status machine: draft → active → archived
- `WorkflowVersion` — immutable version snapshot with DAG step definitions
- `Execution` — status machine: pending → running → completed/failed/cancelled
- `Job` — individual step execution within an Execution
- `Schedule` — cron-based trigger attached to a Workflow
- `Worker` — pool member with heartbeat and assignment tracking
- `ExecutionStatus` / `JobStatus` — value objects enforcing valid transitions
- `RetryPolicy` — configurable backoff strategy

## packages/queue

BullMQ wrapper. Manages job enqueueing, dead-letter storage, and queue metrics.

- `QueueManager` — top-level façade
- `JobQueue` — wraps BullMQ Queue; supports batch enqueue and priority
- `DeadLetterQueue` — Redis sorted-set backed DLQ with TTL
- `QueueMetrics` — snapshots and throughput windows in Redis

## packages/scheduler

Cron-based trigger engine with distributed locking.

- `SchedulerEngine` — tick loop that fires due schedules
- `CronParser` — wraps `cron-parser`; computes next run times
- `TriggerEvaluator` — evaluates whether a schedule should fire now
- `ScheduleLock` — Redis-based distributed lock (SET NX with TTL)

## packages/workers

BullMQ worker pool consuming from Redis queues.

- `WorkerPool` — manages BullMQ Worker instances and heartbeat loop
- `WorkerRegistry` — in-memory registry of active workers with stale pruning
- `StepExecutor` — dispatches step handlers with timeout enforcement
- `RetryHandler` — computes retry delay and eligibility

## packages/analytics

Pure computation: takes arrays of execution records, returns aggregated metrics.

- `AnalyticsEngine` — top-level entry point
- `MetricsAggregator` — success rate, failure rate, avg/p95/p99 duration
- `ThroughputCalculator` — daily/hourly bucketing (UTC)
- `LatencyTracker` — percentile computation with histogram buckets
- `FailureRateAnalyzer` — rolling hourly failure rate windows

## packages/reporting

Report generation and export.

- `ReportBuilder` — builds execution summary or health reports
- `ExecutionSummaryReport` — top failing workflows, success rates
- `WorkflowHealthReport` — health scores with A-F grading and trend
- `CsvExporter` — streaming CSV export

## packages/notifications

Multi-channel notification delivery.

- `NotificationService` — top-level dispatch
- `NotificationRouter` — rule matching engine
- `WebhookChannel` — HTTP POST delivery with HMAC signature
- `EmailChannel` — SMTP-based email
- `SlackChannel` — Slack Incoming Webhook

## packages/search

In-memory search index for workflows and executions.

- `SearchIndex` — inverted content index with org scoping
- `WorkflowIndexer` — indexes workflow names/descriptions; removes archived
- `ExecutionIndexer` — indexes execution metadata
- `SearchQueryBuilder` — filter/sort wrapper over SearchIndex

## packages/audit

Append-only audit trail.

- `AuditLogger` — wraps IAuditRepository; supports bulk logging
- `AuditEvent` — typed event with before/after payloads
- `AuditQuery` — query builder for audit log retrieval

## packages/shared

Utilities used across all packages.

- `pagination` — cursor and offset pagination helpers
- `dateUtils` — UTC-safe date math
- `crypto` — API key generation, hashing, HMAC
- `validation` — cron expression validator, semver checker

## packages/repositories

Interface definitions for all repositories (no implementations).
Implementations live in `apps/api/src/repositories/`.
