import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { WorkerProcess } from '../src/WorkerProcess.js';

vi.mock('@prisma/client', () => ({
  PrismaClient: vi.fn(() => ({
    worker: {
      upsert: vi.fn().mockResolvedValue({ id: 'worker_test' }),
      update: vi.fn().mockResolvedValue({}),
    },
    workflowRun: {
      findUnique: vi.fn(),
      update: vi.fn().mockResolvedValue({}),
    },
  })),
}));

vi.mock('@conduit/queue', () => ({
  QueueManager: vi.fn(() => ({
    dequeue: vi.fn().mockResolvedValue(null),
    acknowledge: vi.fn().mockResolvedValue(undefined),
    nack: vi.fn().mockResolvedValue(undefined),
    isConnected: vi.fn().mockReturnValue(true),
  })),
  QueueItem: {
    create: vi.fn(),
    deserialize: vi.fn(),
  },
}));

describe('WorkerProcess', () => {
  let worker: WorkerProcess;

  const makeWorker = (concurrency = 2) => {
    const { PrismaClient } = require('@prisma/client');
    const { QueueManager } = require('@conduit/queue');
    const Redis = vi.fn(() => ({ on: vi.fn(), connect: vi.fn() }));

    return new WorkerProcess(
      {
        workerId: 'worker_test',
        workerName: 'test-worker',
        hostname: 'localhost',
        organizationId: 'org_1',
        concurrency,
        heartbeatIntervalMs: 30000,
        staleTtlMs: 1800000,
        queuePollTimeoutMs: 1000,
      },
      new PrismaClient(),
      new QueueManager(),
      new Redis() as any,
    );
  };

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('starts and registers worker', async () => {
    worker = makeWorker();
    await worker.start();
    expect(worker.isRunning()).toBe(true);
    await worker.stop();
  });

  it('stops and deregisters worker', async () => {
    worker = makeWorker();
    await worker.start();
    await worker.stop();
    expect(worker.isRunning()).toBe(false);
  });

  it('reports zero active jobs initially', () => {
    worker = makeWorker();
    expect(worker.activeJobs).toBe(0);
  });

  it('does not double-start', async () => {
    worker = makeWorker();
    await worker.start();
    await worker.start(); // second start should be no-op
    expect(worker.isRunning()).toBe(true);
    await worker.stop();
  });

  // TODO: test job processing with mock queue items
  // TODO: test concurrency limit enforcement
  // NOTE: SIGKILL handling cannot be unit tested (TASK-015)
});
