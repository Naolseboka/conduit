# Changelog

All notable changes to Conduit are documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

---

## [Unreleased]

---

## [1.0.0] — 2024-06-15

### Added
- Distributed execution across multiple worker pools with Redis coordination
- Full observability: execution tracing, step-level timing, queue depth metrics
- Worker pool drain and graceful shutdown support
- End-to-end distributed lock coverage for schedule execution
- API v2 workers endpoint for pool introspection

### Changed
- Scheduler lock TTL now configurable via environment variable
- RetryHandler now surfaces delay calculations in API responses

### Fixed
- Race condition in execution status updates under high concurrency
- Worker heartbeat interval now independent of BullMQ polling delay

---

## [0.9.0] — 2024-01-20

### Added
- Notification service with Email, Webhook, and Slack channels
- `NotificationRule` model — configurable per org/workflow/event-type
- Webhook delivery with HMAC-SHA256 signature verification
- Notification retry logic (note: BUG-8 affects 4xx retry behavior)

### Changed
- Audit log now captures IP address and user agent for API requests

### Fixed
- Search index now removes documents when org is deleted

---

## [0.8.0] — 2023-09-12

### Added
- Redis caching for workflow definitions and schedule configs (ADR-006)
- Full-text search index for workflows and executions
- `WorkflowIndexer` and `ExecutionIndexer` packages
- `SearchQueryBuilder` with filter and sort support
- Report snapshots persisted to `ReportSnapshot` table

### Changed
- Workflow fetch now checks Redis cache before DB (5min TTL)
- Schedule load on scheduler tick now cached (5min TTL)

---

## [0.7.0] — 2023-05-08

### Added
- `@conduit/analytics` package with `AnalyticsEngine`, `MetricsAggregator`, `ThroughputCalculator`
- P50/P95/P99 latency percentiles in v2 analytics endpoint
- Failure rate analyzer with rolling hourly windows
- `LatencyTracker` with histogram bucket visualization

### Changed
- v2 `/analytics/summary` now uses `AnalyticsEngine` instead of inline SQL
- v1 `/metrics` endpoint unchanged (per ADR-004 freeze)

### Fixed
- UTC bucketing in throughput calculator (was using server local time in 0.6.x)

---

## [0.6.0] — 2023-01-28

### Added
- Reporting v1: `ExecutionSummaryReport`, `WorkflowHealthReport`
- CSV export via `CsvExporter` (streaming to response)
- `/api/v2/reports` endpoint with JSON and CSV format support
- V1 API frozen per ADR-004

### Known Issues
- CSV streaming occasionally produces empty files under high load (BUG-7)
- Health report window boundary double-counts executions at midnight (BUG-6)

---

## [0.5.0] — 2022-11-14

### Added
- Organization model with `plan` field
- API key management: create, list, rotate, revoke
- `requireApiKey` middleware for all API routes
- Audit logging for all mutating operations
- `AuditLog` database table with retention query

### Changed
- All API endpoints now require Bearer token authentication

---

## [0.4.0] — 2022-07-30

### Added
- `RetryPolicy` value object with exponential backoff
- `RetryHandler` in `@conduit/workers`
- Dead letter queue via `DeadLetterQueue` (Redis sorted set)
- `requeue-dead-letters.ts` maintenance script
- Per-step retry policy configuration in workflow versions

### Known Issues
- Retry backoff is not capped at `maxDelayMs` for 8+ attempts (BUG-2)

---

## [0.3.0] — 2022-03-18

### Added
- `@conduit/queue` package: `QueueManager`, `JobQueue`, `DeadLetterQueue`
- Worker pool implementation with BullMQ (`@conduit/workers`)
- `WorkerPool`, `WorkerRegistry`, `StepExecutor`
- Worker heartbeat with stale detection
- BullMQ replaces pg-queue (ADR-002)

### Changed
- Job execution now goes through Redis queue instead of direct DB polling
- Worker registration persisted to `workers` table

---

## [0.2.0] — 2021-12-04

### Added
- Schedule model with cron expression and timezone fields
- Legacy scheduler (`legacy/scheduler-v1`) using `node-cron`
- `/api/v1/schedules` CRUD endpoints
- `nextRunAt` computation on schedule create

### Known Issues
- Scheduler uses server local time, not schedule timezone (no fix until 0.8.0)
- No distributed locking — multiple scheduler instances fire duplicates

---

## [0.1.0] — 2021-09-02

### Added
- Initial monorepo structure with npm workspaces (ADR-001)
- `@conduit/domain`: `Workflow`, `Execution`, `Job`, `Worker` entities
- `@conduit/shared`: pagination, date utilities, crypto helpers
- `apps/api`: Express server with v1 workflow and execution routes
- Prisma schema: `Organization`, `Workflow`, `WorkflowVersion`, `Execution`, `Job`
- Docker Compose with PostgreSQL and Redis
- `prisma/seed.ts` with sample data
- Basic Jest test setup

[unreleased]: https://github.com/conduit/conduit/compare/v1.0.0...HEAD
[1.0.0]: https://github.com/conduit/conduit/compare/v0.9.0...v1.0.0
[0.9.0]: https://github.com/conduit/conduit/compare/v0.8.0...v0.9.0
[0.8.0]: https://github.com/conduit/conduit/compare/v0.7.0...v0.8.0
[0.7.0]: https://github.com/conduit/conduit/compare/v0.6.0...v0.7.0
[0.6.0]: https://github.com/conduit/conduit/compare/v0.5.0...v0.6.0
[0.5.0]: https://github.com/conduit/conduit/compare/v0.4.0...v0.5.0
[0.4.0]: https://github.com/conduit/conduit/compare/v0.3.0...v0.4.0
[0.3.0]: https://github.com/conduit/conduit/compare/v0.2.0...v0.3.0
[0.2.0]: https://github.com/conduit/conduit/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/conduit/conduit/releases/tag/v0.1.0
