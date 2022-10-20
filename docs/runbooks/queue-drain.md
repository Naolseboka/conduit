# Runbook: Queue Drain

## Purpose

Drain or clear the BullMQ job queue in a controlled manner — for maintenance windows, bad job cleanup, or capacity emergencies.

## Types of Drain

### 1. Soft Drain (recommended)

Stop accepting new jobs but let active jobs complete.

```bash
# Pause the queue (stops workers from picking up new jobs)
redis-cli -u $REDIS_URL MULTI
redis-cli -u $REDIS_URL SET conduit:queue:paused 1
redis-cli -u $REDIS_URL EXEC

# Monitor active job count until it reaches 0
watch -n 5 "redis-cli -u $REDIS_URL LLEN conduit:jobs:active"
```

### 2. Hard Drain (emergency)

Force-move all waiting jobs to failed state immediately.

```bash
# This uses the requeue-dead-letters script
npx ts-node scripts/requeue-dead-letters.ts --dry-run  # preview
npx ts-node scripts/requeue-dead-letters.ts --force-fail-waiting
```

**Warning:** Hard drain will mark jobs as failed. Customers will receive failure notifications if notification rules are configured.

## Dead Letter Queue Management

```bash
# List DLQ entries
redis-cli -u $REDIS_URL ZREVRANGE conduit:dlq:index 0 49 WITHSCORES

# Count DLQ entries
redis-cli -u $REDIS_URL ZCARD conduit:dlq:index

# Requeue specific job from DLQ
curl -X POST $API_URL/api/v2/jobs/dead-letters/<job_id>/requeue \
  -H "Authorization: Bearer $API_KEY"

# Requeue all DLQ jobs (caution: can overwhelm workers)
npx ts-node scripts/requeue-dead-letters.ts --all
```

## Post-Drain Checklist

1. Verify queue depth returns to zero
2. Check that no executions are stuck in `running` state
3. Un-pause the queue: `redis-cli -u $REDIS_URL DEL conduit:queue:paused`
4. Verify worker heartbeats are fresh
5. Monitor failure rate for the next 15 minutes

## Notes

See BUG-4 (TASK-004): dead-letter requeue preserves original `queuedAt` timestamp. Queue wait time metrics will show inflated values for requeued jobs. This is a known issue.
