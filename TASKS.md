# Conduit — Task Backlog

Issues identified through production monitoring, customer reports, and internal audits.

---

## TASK-001 — Scheduler Timezone Drift
Priority: high  
Subsystem: scheduler  
Symptom: Workflows scheduled for 9:00 AM in America/New_York begin running at inconsistent times — sometimes 9:00, sometimes 9:01 or 8:59 — after the schedule is updated mid-hour in summer vs winter.  
Impact: SLA-bound workflows miss their execution windows, causing downstream data pipelines to start late. Customer-visible in dashboards.  
Description: The scheduler computes the next run time after a schedule fires, but uses `new Date()` as the reference instead of anchoring to the previous scheduled time in the configured timezone. When the server clock and the schedule timezone differ, each tick introduces a small drift. Over days, this accumulates to minutes of offset.

---

## TASK-002 — Retry Backoff Unbounded
Priority: high  
Subsystem: workers  
Symptom: Jobs that have failed 8 or more times sit in the retry queue for hours or days before being re-attempted, while the system shows them as `queued`.  
Impact: Data pipelines appear to recover but are actually indefinitely stalled. Operators are misled by the queued status. Manual intervention required to unstick.  
Description: The retry handler computes delay as `2^attempt * initialDelayMs` without capping at `maxDelayMs`. For attempt 10 with initialDelayMs=1000ms, the computed delay is 1024 seconds (~17 minutes) rather than the configured maximum of 60 seconds. The delay grows unboundedly.

---

## TASK-003 — Worker Heartbeat False-Offline
Priority: medium  
Subsystem: workers  
Symptom: Workers are periodically marked offline and removed from the pool even though they are healthy and actively processing jobs. Pool stats show temporary dips in available worker count.  
Impact: Job queue depth spikes during these dip periods as fewer workers are available. Execution latency increases by 2-5x during affected windows.  
Description: The stale threshold check uses `>=` instead of `>`. A worker whose last heartbeat is exactly at the boundary (e.g., last heartbeat 30 seconds ago with a 30-second threshold) is incorrectly classified as stale and marked offline one interval too early.

---

## TASK-004 — Dead-Letter Timestamp Corruption
Priority: medium  
Subsystem: queue  
Symptom: After requeuing dead-letter jobs, the queue wait time metric shows values of hours or days for recently requeued jobs.  
Impact: Queue health dashboards show false alarms. Operations team wastes time investigating phantom queue depth issues.  
Description: When a dead-letter job is requeued, the `queuedAt` timestamp from the original failed attempt is preserved rather than being reset to the current time. The queue wait time metric (`startedAt - queuedAt`) then reflects the time since the original queue entry, not the time since requeue.

---

## TASK-005 — Analytics Duration Discrepancy (Dashboard vs Report)
Priority: high  
Subsystem: analytics  
Symptom: The v2 analytics dashboard shows an average execution duration of 4 minutes for a workflow. The v1 metrics report for the same workflow and time window shows 5 minutes.  
Impact: Customers using the v1 API for SLA calculations see different numbers from the v2 dashboard, creating confusion and support tickets.  
Description: The v2 analytics engine computes `avgDurationMs` using `completedAt - startedAt` (time in execution). The v1 report uses `completedAt - createdAt` (time including queue wait). The difference is queue wait time, which averages ~1 minute for this workflow. Neither is wrong per se — but they are not documented as measuring different things.

---

## TASK-006 — Report Boundary Double-Counting
Priority: medium  
Subsystem: reporting  
Symptom: The WorkflowHealthReport generated at midnight shows slightly higher execution counts than the same report generated 1 minute after midnight for the same 30-day window.  
Impact: Health scores and grade thresholds can flip between report runs. Automated alerts based on health score may fire or clear unpredictably at report generation time.  
Description: The report window filter uses `>=` on the start boundary rather than `>`. Executions with `completedAt` exactly equal to the boundary timestamp are included in both the current window and the previous window comparison, causing double-counting.

---

## TASK-007 — CSV Export Race Condition
Priority: medium  
Subsystem: reporting  
Symptom: Occasionally, downloading a large execution export returns an empty CSV file (headers only, no rows), or a file with headers only partially written.  
Impact: Customers report that exported data is missing. Data pipelines that consume CSV exports fail silently on empty files.  
Description: The CSV exporter writes headers to the output stream before awaiting the row data promise. If the response stream closes or the client disconnects after receiving headers but before rows resolve, the rows are never written. The fix requires awaiting rows before writing any output.

---

## TASK-008 — Webhook Retry on 4xx
Priority: medium  
Subsystem: notifications  
Symptom: When a webhook endpoint returns 400 Bad Request or 403 Forbidden, Conduit retries the delivery up to 3 times. Each retry also fails, increasing load on the recipient and wasting retry budget.  
Impact: Webhook endpoints receiving invalid payloads are hammered with retries. In cases of 401/403, this can trigger rate limiting on the recipient's infrastructure.  
Description: The webhook channel retry logic retries on all non-2xx responses. It should only retry on 5xx (server errors) and network-level failures. 4xx errors indicate a client-side issue that will not resolve on retry.

---

## TASK-009 — Search Returns Orphaned Execution Results
Priority: low  
Subsystem: search  
Symptom: Searching for a workflow name returns execution records but the workflow itself does not appear in search results. Clicking through to the workflow from search results returns 404.  
Impact: Search experience is degraded. Users cannot navigate from an execution search result to its parent workflow.  
Description: When a workflow is archived, `WorkflowIndexer` removes it from the search index. However, `ExecutionIndexer` does not check whether the parent workflow is archived before indexing executions, and execution documents for archived workflows are not removed. The result is orphaned execution documents that reference workflows no longer in the index.

---

## TASK-010 — Audit Log Ordering Ambiguity
Priority: low  
Subsystem: audit  
Symptom: When viewing the audit log for a bulk workflow import (20 workflows created at once), the log entries appear in random order, making it impossible to determine the creation sequence.  
Impact: Compliance teams cannot reconstruct the exact order of bulk operations from the audit log. This is a potential issue during security reviews.  
Description: The bulk audit logger assigns all events in a batch the same `createdAt` millisecond timestamp. When querying audit logs sorted by `createdAt`, the database returns bulk batch entries in arbitrary order because their timestamps are identical.

---

## TASK-011 — Execution History Memory Pressure
Priority: high  
Subsystem: api  
Symptom: The `/api/v2/executions` endpoint is slow (>5s) and occasionally returns 504 for organizations with more than 10,000 executions. Memory usage on API servers spikes during these requests.  
Impact: Large customers cannot use the execution list API reliably. Affects one enterprise customer with ~500,000 executions in 18 months.  
Description: The `findByOrganization` repository method includes `{ jobs: true }` in the Prisma query, eagerly loading all jobs for every returned execution without pagination. For a page of 20 executions, each with 10 jobs, this loads 200 job records unnecessarily. Under load, this causes memory pressure and connection pool exhaustion.

---

## TASK-012 — Schedule Lock Gap
Priority: high  
Subsystem: scheduler  
Symptom: On single-node deployments, some schedules are occasionally skipped entirely — the expected execution is never created even though the schedule shows `isActive: true` and `nextRunAt` in the past.  
Impact: Data pipelines that depend on scheduled execution miss their window. Manual trigger is required for recovery.  
Description: The distributed lock TTL is 30 seconds but the scheduler tick interval is 60 seconds. After the lock expires at 30s, no scheduler holds the lock for the 30s gap before the next tick at 60s. On a single node, the next tick correctly acquires the lock — but if the lock expiry coincides with a tick boundary, the schedule can be skipped for an entire cycle.

---

## TASK-013 — Throughput Timezone Disagreement
Priority: medium  
Subsystem: analytics  
Symptom: The throughput chart in the v2 dashboard shows different daily totals than the v1 metrics CSV export for the same date range, specifically on dates that span a timezone boundary (e.g., US/Eastern customers see discrepancies on Monday mornings).  
Impact: Business reporting is inconsistent. Analytics teams cannot reconcile dashboard numbers with exported data.  
Description: The v2 `ThroughputCalculator` groups executions by UTC day. The v1 legacy calculator groups by local business day (server local time). For US-East customers, Monday's UTC day starts at Sunday 8 PM local time, causing different groupings.

---

## TASK-014 — Step Input Data Leak
Priority: high  
Subsystem: workers  
Symptom: In workflows with parallel steps, step B can read inputs that were only intended for step A, including sensitive configuration values.  
Impact: Data isolation between parallel steps is broken. Sensitive values (API keys, PII) passed as step-specific input can be read by sibling steps. Potential compliance issue.  
Description: `StepExecutor` passes the full `executionInput` object to each step context rather than scoping it to the step's declared inputs. Steps can read any key from the execution's input, including keys meant for other steps.

---

## TASK-015 — Semver Misleading Version Bumps
Priority: low  
Subsystem: domain  
Symptom: After publishing a new workflow version that changes the input schema in a breaking way, the version is bumped from `1.2.3` to `1.2.4` (patch) instead of `2.0.0` (major). Existing callers fail with schema validation errors at runtime.  
Impact: Callers cannot determine from the version number whether a workflow version is backward compatible. Breaking changes are invisible in version history.  
Description: `WorkflowVersion.bumpVersion()` always increments the patch component regardless of whether the change is a breaking schema change (major bump) or a backward-compatible addition (minor bump). The method has no awareness of the diff between old and new schemas.

---

## TASK-016 — Cache Invalidation on Workflow Publish
Priority: medium  
Subsystem: api  
Symptom: After publishing a new version of a workflow, the first execution triggered in the next 5 minutes sometimes runs with the old step definitions.  
Impact: Data corruption if the new version has different step logic. Operators see unexpected behavior immediately after deploys.  
Description: When a workflow version is published, the Redis cache key for the workflow definition is not invalidated synchronously. The cache TTL is 5 minutes, so stale definitions persist for up to 5 minutes after publish. The invalidation call should happen atomically with the database write.

---

## TASK-017 — Notification Delivery Deduplication
Priority: medium  
Subsystem: notifications  
Symptom: When an execution fails and is retried, multiple webhook notifications are sent for the same failure event if the retry also fails. Recipients receive duplicate failure alerts.  
Impact: Downstream systems that process webhook events (e.g., incident management tools) create duplicate incidents for the same execution failure.  
Description: Notification dispatch does not check whether an event has already been delivered for the same execution+event-type combination. Each state change triggers a new notification without deduplication.

---

## TASK-018 — Parallel Step Output Merging
Priority: medium  
Subsystem: workers  
Symptom: When two parallel steps complete and both write to the same output key, the last write wins unpredictably. Downstream steps receive inconsistent data depending on which parallel step finishes last.  
Impact: Non-deterministic workflow behavior. Test environments work correctly but production results differ.  
Description: When merging outputs from parallel steps into the shared execution context, there is no conflict resolution strategy. The last `Object.assign` overwrites earlier step outputs without warning. Output schemas should declare namespace prefixes per step to avoid collisions.

---

## TASK-019 — Worker Pool Drain Behavior
Priority: medium  
Subsystem: workers  
Symptom: When a worker pool is signaled to drain, jobs already picked up by draining workers are occasionally re-queued after the worker shuts down, causing double-processing.  
Impact: Idempotent steps handle this gracefully, but non-idempotent steps (external API calls, DB inserts) may execute twice.  
Description: The drain sequence marks workers as `draining` but does not prevent BullMQ from re-queuing jobs whose BullMQ locks expire during the drain window. The BullMQ stall detection interval needs to be aligned with the drain grace period.

---

## TASK-020 — Queue Priority Inversion
Priority: low  
Subsystem: queue  
Symptom: High-priority jobs (priority=1) occasionally wait behind lower-priority jobs (priority=5) when the queue is under heavy load.  
Impact: SLA-bound high-priority workflows miss their guaranteed execution windows.  
Description: When multiple workers poll simultaneously, BullMQ's priority queue can exhibit priority inversion under specific Redis timing conditions. This is a known BullMQ issue (see upstream issue #1234). Workaround: use separate queue names per priority tier.

---

## TASK-021 — Execution Cancellation Propagation
Priority: high  
Subsystem: workers  
Symptom: Cancelling a running execution via the API marks the execution as `cancelled` in the database, but jobs that are already `queued` in BullMQ continue to be picked up and executed by workers.  
Impact: Cancelled executions still consume worker capacity and may produce side effects.  
Description: The cancel API endpoint only updates the execution status in PostgreSQL. It does not remove queued jobs from BullMQ or signal running workers to stop. Workers have no mechanism to check whether their parent execution has been cancelled.

---

## TASK-022 — Cron Expression Validation Edge Cases
Priority: low  
Subsystem: scheduler  
Symptom: Certain valid but unusual cron expressions (e.g., `0 0 31 * *` — midnight on the 31st of every month) are accepted but cause `cron-parser` to throw at runtime when the month has fewer than 31 days.  
Impact: Schedules with these expressions silently stop executing for months that lack the specified day, with no error surfaced to the user.  
Description: The cron validator accepts syntactically valid expressions but does not simulate forward execution to detect expressions that will never fire or will throw for certain calendar months.

---

## TASK-023 — Search Ranking for Archived Resources
Priority: low  
Subsystem: search  
Symptom: Search results mix active and archived resources without any visual distinction or ranking preference. Archived workflow versions appear above active ones.  
Impact: Users must visually inspect each result to identify whether it is active or archived, slowing search workflows.  
Description: The search scoring function counts term frequency but does not apply any penalty to archived resources. Archived results should be ranked lower than active ones, or filtered out by default with an opt-in `include-archived` parameter.

---

## TASK-024 — Report Export Missing Org Filter
Priority: medium  
Subsystem: reporting  
Symptom: CSV exports from the `/api/v2/reports/export` endpoint occasionally include execution records from other organizations when run under high concurrency.  
Impact: Potential data leak between tenants. PII in execution input/output fields exposed to wrong organization.  
Description: The `ReportBuilder.buildCsvExport` function receives a pre-loaded array of `ExecutionRecord[]` from the API handler. Under concurrent requests, a race condition in the in-memory execution cache can cause records from a previous request's org context to bleed into the current request's export.

---

## TASK-025 — Audit Log Retention Policy
Priority: low  
Subsystem: audit  
Symptom: The `audit_logs` table grows without bound. Orgs on the free plan accumulate years of audit data with no automated cleanup.  
Impact: Database storage costs increase linearly with time. Query performance degrades as the table grows to millions of rows.  
Description: The `AuditRepository.deleteOlderThan` method exists but is never called automatically. There is no background job or cron that enforces per-org retention policies. Free plan should retain 30 days, enterprise should retain 365 days.

---

## TASK-026 — API Key Rotation Without Downtime
Priority: medium  
Subsystem: api  
Symptom: When an operator rotates an API key, there is a window where the old key has been revoked but the new key has not been distributed to all consumers. Requests fail with 401 during this window.  
Impact: Production API consumers experience brief authentication failures during key rotation, requiring careful coordination.  
Description: The key rotation flow immediately revokes the old key and creates a new one. There is no overlap window where both keys are valid. The API should support a "pending rotation" state where both old and new keys are valid for a configurable grace period.

---

## TASK-027 — Schedule Backfill on Missed Runs
Priority: medium  
Subsystem: scheduler  
Symptom: After a scheduler downtime of several hours, schedules that should have fired during the outage are silently skipped. No backfill executions are created.  
Impact: Data pipelines that depend on scheduled cadence have gaps in their output data corresponding to the downtime period.  
Description: The scheduler only fires schedules whose `nextRunAt <= now`. After a downtime, `nextRunAt` is advanced to the next future occurrence, skipping all missed occurrences. There is no backfill logic for missed runs.

---

## TASK-028 — Worker Registration on Restart
Priority: low  
Subsystem: workers  
Symptom: When a worker process restarts (e.g., due to OOM or deploy), it registers with a new ID rather than reclaiming its previous registration. The old registration lingers in `offline` state.  
Impact: The `workers` table accumulates ghost records over time. Pool stats show inflated `offline` counts.  
Description: Worker registration always creates a new record. On restart, the worker should check for an existing record with the same `hostname` and `pid`, and either reclaim it or explicitly mark the old one as `offline` before creating a new registration.

---

## TASK-029 — Analytics Window Boundary Alignment
Priority: low  
Subsystem: analytics  
Symptom: The 30-day analytics window for an organization shows different totals depending on the time of day the query is run — even for the same calendar days.  
Impact: Dashboards show slightly different numbers when refreshed at different times of day, confusing users who expect stable historical data.  
Description: `windowStartUTC` computes the start of the window relative to `now`, not relative to the start of the current UTC day. A query at 1 AM and a query at 11 PM use different 30-day windows, causing the earliest day in the window to be partially included or excluded.

---

## TASK-030 — Execution Input Schema Validation
Priority: medium  
Subsystem: api  
Symptom: Triggering an execution with an input that doesn't match the workflow's declared `inputSchema` succeeds with 202. The execution then fails immediately in the first step with a schema validation error.  
Impact: Users receive a deferred failure instead of an immediate validation error. The failure shows up as a `failed` execution rather than a 400 response, creating noise in execution history.  
Description: The execution trigger endpoint does not validate the provided `input` against the workflow version's `inputSchema` before creating the execution. Validation should happen synchronously at trigger time.

---

## TASK-031 — Dead-Letter Replay Ordering
Priority: low  
Subsystem: queue  
Symptom: When replaying multiple dead-letter jobs from the same workflow, the jobs are replayed in LIFO order (last-failed, first-replayed) rather than the original FIFO order.  
Impact: Data pipelines that depend on ordered processing produce incorrect results when dead-letter jobs are replayed out of order.  
Description: The dead-letter index is a Redis sorted set ordered by `failedAt` (descending for `ZREVRANGE` queries). Replay via `requeueDeadLetter` iterates in this order. There is no option to replay in original enqueue order.

---

## TASK-032 — Metrics Endpoint Cardinality
Priority: medium  
Subsystem: api  
Symptom: The metrics endpoint becomes slow (>2s) for organizations with more than 500 unique workflows as workflow count grows. Response time degrades linearly.  
Impact: Dashboard load times degrade for large organizations. The analytics summary endpoint becomes unusable above ~1,000 workflows.  
Description: The analytics summary aggregates metrics per workflow without any limit or pre-aggregation. For organizations with many workflows, the in-memory aggregation iterates over all execution records for all workflows on each request. Pre-aggregated snapshots (stored in `ReportSnapshot`) should be used for the summary endpoint.
