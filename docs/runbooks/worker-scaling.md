# Runbook: Worker Scaling

## Overview

Conduit workers are stateless and horizontally scalable. Workers register themselves with the `WorkerRegistry` and consume from BullMQ queues in Redis.

## Scaling Up

### Adding Workers

Each worker process can handle multiple concurrent jobs (controlled by `maxConcurrency` config).

```bash
# Deploy additional worker instances via docker-compose scale
docker-compose up --scale worker=8

# Or deploy manually
NODE_ENV=production WORKER_POOL_ID=pool-default \
  WORKER_CONCURRENCY=4 \
  node dist/worker.js
```

### Recommended Pool Sizes

| Workload | Workers | Concurrency per Worker |
|----------|---------|----------------------|
| Light (< 100 jobs/min) | 2 | 2 |
| Medium (100-500 jobs/min) | 4 | 4 |
| Heavy (> 500 jobs/min) | 8+ | 4-8 |

## Scaling Down

### Graceful Scale-Down

```bash
# Signal workers to drain (they stop accepting new jobs)
# Workers will self-terminate after current jobs complete
docker-compose stop worker
```

Workers drain themselves on SIGTERM. Allow 5 minutes for drain before force-killing.

### Monitoring During Scale-Down

```bash
# Watch worker statuses
psql $DATABASE_URL -c "
  SELECT pool_id, status, COUNT(*) 
  FROM workers 
  GROUP BY pool_id, status;
"
```

## Worker Health

Workers send heartbeats every 10 seconds. A worker is considered stale after 30 seconds without a heartbeat and is marked `offline`.

**Note (BUG-3):** Due to an off-by-one bug in the stale check (`>=` instead of `>`), workers whose last heartbeat is exactly at the stale threshold are marked offline prematurely. In practice this causes ~1-2% of healthy workers to be incorrectly removed from the pool on each pruning cycle. See TASK-003.

## Queue Priority

BullMQ supports job priority (lower number = higher priority):
- Priority 1: Critical/SLA executions
- Priority 5: Default
- Priority 10: Batch/background jobs

Workers always pick up the highest-priority available job first.

## Troubleshooting

### Workers not picking up jobs

1. Check Redis connectivity: `redis-cli -u $REDIS_URL PING`
2. Verify queue is not paused: `redis-cli -u $REDIS_URL GET conduit:queue:paused`
3. Check worker logs for connection errors
4. Verify the worker pool ID matches the queue name

### High memory usage on workers

See TASK-014 (StepExecutor passes full execution input to steps instead of step-scoped input). Under high-input scenarios this inflates memory per step. Workaround: limit input size via workflow inputSchema validation.
