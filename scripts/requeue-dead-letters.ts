#!/usr/bin/env ts-node
/**
 * Requeue dead-letter jobs back to the main processing queue.
 *
 * Usage:
 *   ts-node scripts/requeue-dead-letters.ts [--dry-run] [--limit=50] [--workflow-id=wf-xxx]
 *
 * Note: Due to BUG-4, requeued jobs will retain their original queuedAt timestamp,
 * causing inflated queue wait time metrics. This is a known limitation.
 */
import { QueueManager } from '../packages/queue/src/QueueManager';
import { Redis } from 'ioredis';

const REDIS_URL = process.env.REDIS_URL ?? 'redis://localhost:6379';
const DRY_RUN = process.argv.includes('--dry-run');
const LIMIT_ARG = process.argv.find(a => a.startsWith('--limit='));
const LIMIT = LIMIT_ARG ? parseInt(LIMIT_ARG.split('=')[1], 10) : 50;
const WORKFLOW_ARG = process.argv.find(a => a.startsWith('--workflow-id='));
const WORKFLOW_FILTER = WORKFLOW_ARG ? WORKFLOW_ARG.split('=')[1] : undefined;

async function main() {
  console.log(`Requeue dead letters (dry-run: ${DRY_RUN}, limit: ${LIMIT}${WORKFLOW_FILTER ? `, workflow: ${WORKFLOW_FILTER}` : ''})`);

  const queueManager = new QueueManager({ redisUrl: REDIS_URL });

  let entries = await queueManager.listDeadLetters(LIMIT);

  if (WORKFLOW_FILTER) {
    entries = entries.filter(e => e.workflowId === WORKFLOW_FILTER);
    console.log(`Filtered to ${entries.length} entries for workflow ${WORKFLOW_FILTER}`);
  }

  if (entries.length === 0) {
    console.log('No dead-letter entries found.');
    await queueManager.close();
    return;
  }

  console.log(`Found ${entries.length} dead-letter entries:`);
  for (const entry of entries) {
    console.log(`  - ${entry.jobId} (workflow: ${entry.workflowId}, step: ${entry.stepName}, attempts: ${entry.attemptCount}, failed: ${entry.failedAt.toISOString()})`);
  }

  if (DRY_RUN) {
    console.log('\n(dry-run: no jobs requeued)');
    await queueManager.close();
    return;
  }

  let successCount = 0;
  let failCount = 0;

  for (const entry of entries) {
    try {
      const result = await queueManager.requeueDeadLetter(entry.jobId);
      if (result) {
        successCount++;
        // Note: result.originalQueuedAt still holds the old timestamp due to BUG-4
        console.log(`  ✓ Requeued ${entry.jobId} (originalQueuedAt: ${result.originalQueuedAt.toISOString()})`);
      } else {
        console.log(`  ✗ Not found: ${entry.jobId}`);
        failCount++;
      }
    } catch (err) {
      console.error(`  ✗ Failed to requeue ${entry.jobId}:`, err);
      failCount++;
    }
  }

  console.log(`\nRequeue complete: ${successCount} succeeded, ${failCount} failed`);

  await queueManager.close();
}

main().catch(err => {
  console.error('Script failed:', err);
  process.exit(1);
});
