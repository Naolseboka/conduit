import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { QueueManager } from '../src/QueueManager.js';
import { QueueItem } from '../src/QueueItem.js';

// Mock ioredis
vi.mock('ioredis', () => {
  const redisMock = {
    on: vi.fn(),
    connect: vi.fn().mockResolvedValue(undefined),
    quit: vi.fn().mockResolvedValue(undefined),
    lpush: vi.fn().mockResolvedValue(1),
    rpush: vi.fn().mockResolvedValue(1),
    brpop: vi.fn().mockResolvedValue(null),
    llen: vi.fn().mockResolvedValue(0),
    get: vi.fn().mockResolvedValue('0'),
    del: vi.fn().mockResolvedValue(1),
    incr: vi.fn().mockResolvedValue(1),
    lrange: vi.fn().mockResolvedValue([]),
    pipeline: vi.fn().mockReturnValue({
      lpush: vi.fn().mockReturnThis(),
      exec: vi.fn().mockResolvedValue([]),
    }),
  };
  return { default: vi.fn(() => redisMock) };
});

describe('QueueManager', () => {
  let manager: QueueManager;

  beforeEach(async () => {
    manager = new QueueManager({ redisUrl: 'redis://localhost:6379' });
    await manager.connect();
    // Manually set connected state for tests
    (manager as any)._connected = true;
  });

  afterEach(async () => {
    await manager.disconnect();
  });

  it('enqueues an item to the correct bucket', async () => {
    const item = QueueItem.create({
      runId: 'run_1',
      workflowId: 'wf_1',
      organizationId: 'org_1',
      priority: 10,
      payload: {},
      maxAttempts: 3,
    });

    await manager.enqueue(item);
    // Priority 10 → critical bucket
    const redis = (manager as any)._redis;
    expect(redis.lpush).toHaveBeenCalledWith(
      expect.stringContaining('critical'),
      expect.any(String),
    );
  });

  it('routes normal priority to normal bucket', async () => {
    const item = QueueItem.create({
      runId: 'run_2',
      workflowId: 'wf_1',
      organizationId: 'org_1',
      priority: 5,
      payload: {},
      maxAttempts: 3,
    });

    await manager.enqueue(item);
    const redis = (manager as any)._redis;
    expect(redis.lpush).toHaveBeenCalledWith(
      expect.stringContaining('normal'),
      expect.any(String),
    );
  });

  it('tracks in-flight items after dequeue', async () => {
    const serialized = JSON.stringify({
      id: 'qi_test',
      runId: 'run_3',
      workflowId: 'wf_1',
      organizationId: 'org_1',
      priority: 5,
      payload: {},
      enqueuedAt: new Date().toISOString(),
      attempts: 0,
      maxAttempts: 3,
    });

    const redis = (manager as any)._redis;
    redis.brpop.mockResolvedValueOnce(['conduit:queue:normal', serialized]);

    const item = await manager.dequeue();
    expect(item).not.toBeNull();
    expect((manager as any)._inFlight.size).toBe(1);
  });

  it('removes item from in-flight on acknowledge', async () => {
    const item = QueueItem.create({
      runId: 'run_4',
      workflowId: 'wf_1',
      organizationId: 'org_1',
      priority: 5,
      payload: {},
      maxAttempts: 3,
    });
    (manager as any)._inFlight.set(item.id, item);

    await manager.acknowledge(item.id);
    expect((manager as any)._inFlight.size).toBe(0);
  });

  it('returns null when queue is empty', async () => {
    const result = await manager.dequeue();
    expect(result).toBeNull();
  });

  // TODO: add tests for dead letter queue overflow behavior
  // TODO: test reconnect requeue order (documents the known RPUSH bug)
});
