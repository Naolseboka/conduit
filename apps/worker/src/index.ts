import { PrismaClient } from '@prisma/client';
import Redis from 'ioredis';
import { QueueManager } from '@conduit/queue';
import { WorkerProcess } from './WorkerProcess.js';
import { generateId } from '@conduit/shared';

const DATABASE_URL = process.env['DATABASE_URL'] ?? 'postgresql://conduit:conduit_secret@localhost:5432/conduit_dev';
const REDIS_URL = process.env['REDIS_URL'] ?? 'redis://localhost:6379';
const WORKER_NAME = process.env['WORKER_NAME'] ?? `worker-${process.env['HOSTNAME'] ?? 'local'}`;
const WORKER_CONCURRENCY = parseInt(process.env['WORKER_CONCURRENCY'] ?? '4', 10);
const WORKER_HEARTBEAT_INTERVAL_MS = parseInt(process.env['WORKER_HEARTBEAT_INTERVAL_MS'] ?? '30000', 10);
const WORKER_STALE_TTL_MS = parseInt(process.env['WORKER_STALE_TTL_MS'] ?? '1800000', 10); // 30 min — too long (TASK-015)
const ORGANIZATION_ID = process.env['ORGANIZATION_ID'] ?? 'org_platform';

async function main(): Promise<void> {
  console.log('[Worker] Starting Conduit worker process...');

  const prisma = new PrismaClient({ datasources: { db: { url: DATABASE_URL } } });
  const redis = new Redis(REDIS_URL, { maxRetriesPerRequest: 3 });
  const queueManager = new QueueManager({
    redisUrl: REDIS_URL,
    prefix: process.env['REDIS_QUEUE_PREFIX'] ?? 'conduit:queue',
    pollTimeoutMs: parseInt(process.env['WORKER_QUEUE_POLL_TIMEOUT_MS'] ?? '5000', 10),
  });

  try {
    await prisma.$connect();
    console.log('[Worker] Database connected');
    await queueManager.connect();
    console.log('[Worker] Queue connected');
  } catch (err) {
    console.error('[Worker] Failed to connect:', err);
    process.exit(1);
  }

  const workerId = generateId('worker');
  const worker = new WorkerProcess(
    {
      workerId,
      workerName: WORKER_NAME,
      hostname: process.env['HOSTNAME'] ?? 'localhost',
      organizationId: ORGANIZATION_ID,
      concurrency: WORKER_CONCURRENCY,
      heartbeatIntervalMs: WORKER_HEARTBEAT_INTERVAL_MS,
      staleTtlMs: WORKER_STALE_TTL_MS,
      queuePollTimeoutMs: 5000,
    },
    prisma,
    queueManager,
    redis,
  );

  worker.on('job:started', ({ runId }) => console.log(`[Worker] Processing run: ${runId}`));
  worker.on('job:completed', ({ runId }) => console.log(`[Worker] Completed run: ${runId}`));
  worker.on('job:failed', ({ runId, error }) => console.error(`[Worker] Failed run: ${runId}`, error.message));

  await worker.start();
  console.log(`[Worker] Worker ${workerId} ready (concurrency: ${WORKER_CONCURRENCY})`);
}

main().catch(err => {
  console.error('[Worker] Fatal error:', err);
  process.exit(1);
});
