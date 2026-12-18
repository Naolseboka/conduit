# Conduit

**Distributed Workflow & Data Processing Engine**

Conduit allows engineering teams to define, execute, schedule, and monitor multi-step data workflows across distributed worker pools.

## Features

- **DAG Workflow Execution** — define workflows as directed acyclic graphs of typed steps
- **Distributed Workers** — horizontally scalable worker pools via BullMQ + Redis
- **Cron Scheduling** — timezone-aware cron triggers with distributed locking
- **Retry Policies** — per-step exponential backoff with configurable limits
- **Analytics** — execution metrics, latency percentiles, and failure rate analysis
- **Reporting** — health reports, execution summaries, CSV export
- **Notifications** — webhook, email, and Slack delivery on execution events
- **Search** — full-text search over workflows and executions
- **Audit Log** — append-only trail of all mutating operations
- **Multi-tenancy** — org-scoped data and API keys

## Repository Structure

```
conduit/
├── apps/
│   ├── api/          # Express REST API (v1 + v2)
│   └── web/          # React dashboard
├── packages/
│   ├── domain/       # Core entities and value objects
│   ├── queue/        # BullMQ job queue abstractions
│   ├── scheduler/    # Cron engine with distributed locks
│   ├── workers/      # Worker pool and step executor
│   ├── analytics/    # Metrics aggregation
│   ├── reporting/    # Reports and CSV export
│   ├── notifications/# Email, webhook, Slack delivery
│   ├── search/       # Full-text search index
│   ├── audit/        # Audit logging
│   ├── shared/       # Utilities (crypto, pagination, dates)
│   └── repositories/ # Repository interfaces
├── legacy/
│   └── scheduler-v1/ # Original node-cron scheduler (2021, deprecated)
├── docs/
│   ├── adr/          # Architecture decision records
│   ├── architecture/ # System overview and subsystem docs
│   └── runbooks/     # Operational runbooks
└── scripts/          # Maintenance scripts
```

## Quick Start

### Prerequisites

- Node.js 20+
- Docker and Docker Compose

### Development

```bash
# Clone and install
git clone https://github.com/Naolseboka/conduit.git
cd conduit
npm install

# Start infrastructure
docker-compose up postgres redis -d

# Run database migrations
npm run db:migrate

# Seed development data
npm run db:seed

# Start API server
npm run dev --workspace=apps/api

# Start web dashboard
npm run dev --workspace=apps/web
```

### Using Docker Compose (full stack)

```bash
docker-compose up
```

API available at `http://localhost:3000`  
Dashboard available at `http://localhost:5173`

## API

### Authentication

All API endpoints require a Bearer token:

```bash
curl -H "Authorization: Bearer cdt_<your-api-key>" \
  http://localhost:3000/api/v2/workflows
```

### V1 vs V2

- `/api/v1/` — frozen as of 2023-01; backward compatible; no new features
- `/api/v2/` — current; paginated responses; richer query options

See [ADR-004](docs/adr/004-v1-api-freeze.md) for details.

## Testing

```bash
# All tests
npm test

# Domain tests
npm test --workspace=packages/domain

# API tests
npm run test:api

# Integration tests
npm run test:integration
```

## Architecture

See [docs/architecture/overview.md](docs/architecture/overview.md) for a full system description.

Key ADRs:
- [ADR-001](docs/adr/001-monorepo-structure.md) — npm workspaces monorepo
- [ADR-002](docs/adr/002-bullmq-over-pg-queue.md) — BullMQ for job queuing
- [ADR-003](docs/adr/003-execution-state-machine.md) — explicit state machines
- [ADR-004](docs/adr/004-v1-api-freeze.md) — v1 API freeze
- [ADR-005](docs/adr/005-analytics-rewrite.md) — analytics package
- [ADR-006](docs/adr/006-redis-caching.md) — Redis caching strategy

## License

MIT, see [LICENSE](LICENSE).
