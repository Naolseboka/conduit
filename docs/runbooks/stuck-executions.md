# Runbook: Stuck Executions

## Symptom

Executions remain in `running` or `pending` state for longer than expected (> 2× the p95 duration for that workflow).

## Common Causes

1. **Worker died mid-execution** — the worker process crashed after picking up a job but before marking it complete. The job in BullMQ may be in `active` state without a live consumer.

2. **ScheduleLock gap** — see TASK-012. Due to the lock TTL being shorter than the scheduler tick interval, a schedule may not fire and an execution never gets created.

3. **Step dependency deadlock** — a step is waiting on a dependency that failed with `skipped` status. The execution will never complete without intervention.

4. **Queue depth exceeded** — the worker pool is saturated. Execution is `pending` but no worker is available to pick it up.

## Diagnosis Steps

```bash
# 1. Find long-running executions
psql $DATABASE_URL -c "
  SELECT id, workflow_id, status, started_at, 
         EXTRACT(EPOCH FROM (NOW() - started_at)) / 60 AS minutes_running
  FROM executions
  WHERE status = 'running'
    AND started_at < NOW() - INTERVAL '30 minutes'
  ORDER BY started_at ASC
  LIMIT 20;
"

# 2. Check BullMQ active jobs
redis-cli -u $REDIS_URL LLEN conduit:jobs:active

# 3. Check worker heartbeats
psql $DATABASE_URL -c "
  SELECT id, pool_id, status, last_heartbeat_at,
         EXTRACT(EPOCH FROM (NOW() - last_heartbeat_at)) AS seconds_since_heartbeat
  FROM workers
  WHERE status NOT IN ('offline', 'draining')
  ORDER BY last_heartbeat_at ASC;
"
```

## Remediation

### Option A: Force-fail and retry
```bash
# Mark execution as failed and re-trigger
psql $DATABASE_URL -c "
  UPDATE executions SET status = 'failed', completed_at = NOW()
  WHERE id = '<execution_id>';
"
# Then re-trigger via API
curl -X POST $API_URL/api/v2/executions \
  -H "Authorization: Bearer $API_KEY" \
  -d '{"workflowId": "<workflow_id>", "input": {}}'
```

### Option B: Drain and restart worker pool
If workers appear healthy but queue is backed up:
```bash
# Signal workers to drain
curl -X POST $API_URL/api/v2/workers/drain \
  -H "Authorization: Bearer $API_KEY"
# Wait 60s, then restart worker processes
```

## Prevention

- Set `timeoutMs` on all step definitions
- Monitor the `conduit.executions.running_too_long` alert
- See TASK-021 for execution cancellation propagation improvements
