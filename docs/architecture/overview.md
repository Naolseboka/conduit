# Conduit Architecture Overview

## System Overview

Conduit is a distributed workflow and data processing engine. At its core, it allows engineers to define multi-step DAG workflows, execute them on a distributed worker pool, schedule them via cron, and monitor their progress.

```
┌─────────────────────────────────────────────────────────────────┐
│                         Client Layer                             │
│          REST API (v1, v2)          Web Dashboard                │
└───────────────────────┬─────────────────────────────────────────┘
                        │
┌───────────────────────▼─────────────────────────────────────────┐
│                      API Gateway (Express)                       │
│   Auth Middleware → Route Handlers → Domain Services            │
└───────┬───────────────┬─────────────────┬───────────────────────┘
        │               │                 │
┌───────▼──────┐ ┌──────▼──────┐ ┌───────▼─────────────────────┐
│  Scheduler   │ │  Analytics  │ │     Notification Service     │
│  Engine      │ │  Engine     │ │     (Email/Webhook/Slack)    │
└──────┬───────┘ └─────────────┘ └─────────────────────────────┘
       │
┌──────▼────────────────────────────────────────────────────────┐
│                     Queue Layer (BullMQ + Redis)               │
│              JobQueue   DeadLetterQueue   QueueMetrics         │
└──────┬────────────────────────────────────────────────────────┘
       │
┌──────▼────────────────────────────────────────────────────────┐
│                       Worker Pool                              │
│          WorkerPool → StepExecutor → RetryHandler             │
└──────┬────────────────────────────────────────────────────────┘
       │
┌──────▼────────────────────────────────────────────────────────┐
│                    Persistence Layer                           │
│          PostgreSQL (via Prisma)    Redis (cache + queues)     │
└───────────────────────────────────────────────────────────────┘
```

## Key Subsystems

### 1. API (`apps/api`)
Express.js HTTP API serving both v1 (frozen) and v2 (current) routes. Authentication via API keys stored hashed in PostgreSQL. Stateless — horizontally scalable.

### 2. Scheduler (`packages/scheduler`)
Polls PostgreSQL every 60 seconds for due schedules. Uses Redis distributed locks (ScheduleLock) to ensure only one node fires each schedule. Parses cron expressions via `cron-parser`.

### 3. Worker Pool (`packages/workers`)
BullMQ workers that consume from Redis queues. Each worker registers with `WorkerRegistry`, heartbeats every 10s, and executes steps via `StepExecutor`. Retry logic handled by `RetryHandler`.

### 4. Analytics (`packages/analytics`)
Pure in-memory analytics engine. Takes `ExecutionRecord[]` as input and computes aggregated metrics, throughput, latency distributions, and failure rates.

### 5. Reporting (`packages/reporting`)
Builds reports from analytics data. Supports JSON and CSV output. Report snapshots are periodically stored in `ReportSnapshot` table.

### 6. Notifications (`packages/notifications`)
Routes notification events to configured channels (email, webhook, Slack) based on `NotificationRule` records. Dispatched asynchronously after execution status changes.

### 7. Search (`packages/search`)
In-memory inverted index over workflow and execution documents. Indexed on workflow creation/update; queried via `SearchQueryBuilder`.

### 8. Audit (`packages/audit`)
Append-only audit log. All mutating operations (workflow publish, execution trigger, API key creation) emit audit events via `AuditLogger`.

## Data Flow: Execution Trigger

1. Client POSTs to `/api/v2/executions` with `workflowId` and `input`
2. API loads workflow from DB (or Redis cache), validates it's active
3. `Execution` entity created with status `pending`, persisted to PostgreSQL
4. Jobs created for each step in topological order
5. Jobs enqueued to BullMQ via `QueueManager.enqueue()`
6. Worker picks up job, executes via `StepExecutor`
7. On completion, worker updates job status, checks if all sibling steps done
8. If all steps complete, execution is marked `completed`
9. `NotificationService` dispatches events to matching rules
10. Analytics index updated with new execution record

## Multi-tenancy

All data is scoped by `organizationId`. API keys are tied to organizations. All queries filter by `organizationId` and cache keys include the org ID as prefix.
