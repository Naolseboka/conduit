import { DeadLetterQueue, DeadLetterEntry } from '../DeadLetterQueue';

const mockRedis = {
  pipeline: jest.fn(),
  get: jest.fn(),
  set: jest.fn(),
  del: jest.fn(),
  zrevrange: jest.fn(),
  zrange: jest.fn(),
  zadd: jest.fn(),
  zrem: jest.fn(),
  zcard: jest.fn(),
};

function makePipeline(responses: Array<[null, unknown]>) {
  let cmds: Array<() => void> = [];
  return {
    set: jest.fn().mockReturnThis(),
    zadd: jest.fn().mockReturnThis(),
    del: jest.fn().mockReturnThis(),
    zrem: jest.fn().mockReturnThis(),
    get: jest.fn().mockReturnThis(),
    exec: jest.fn().mockResolvedValue(responses),
  };
}

function makeDLQEntry(overrides: Partial<DeadLetterEntry> = {}): DeadLetterEntry {
  return {
    jobId: 'job-1',
    executionId: 'exec-1',
    stepName: 'step-a',
    workflowId: 'wf-1',
    payload: { data: 'value' },
    errorMessage: 'Something failed',
    failedAt: new Date('2024-06-01T10:00:00Z'),
    attemptCount: 3,
    originalQueuedAt: new Date('2024-06-01T09:00:00Z'),
    ...overrides,
  };
}

describe('DeadLetterQueue', () => {
  let dlq: DeadLetterQueue;

  beforeEach(() => {
    jest.clearAllMocks();
    const pipeline = makePipeline([[null, 1], [null, 1]]);
    mockRedis.pipeline.mockReturnValue(pipeline);
    dlq = new DeadLetterQueue(mockRedis as any, 'dlq', 604800);
  });

  describe('push', () => {
    it('stores entry via pipeline set+zadd', async () => {
      const pipeline = makePipeline([[null, 'OK'], [null, 1]]);
      mockRedis.pipeline.mockReturnValue(pipeline);

      await dlq.push(makeDLQEntry());
      expect(pipeline.set).toHaveBeenCalledWith(
        'dlq:entry:job-1',
        expect.stringContaining('job-1'),
        'EX',
        604800
      );
      expect(pipeline.zadd).toHaveBeenCalled();
      expect(pipeline.exec).toHaveBeenCalled();
    });
  });

  describe('get', () => {
    it('returns null when key missing', async () => {
      mockRedis.get.mockResolvedValue(null);
      const result = await dlq.get('missing-id');
      expect(result).toBeNull();
    });

    it('parses entry and converts dates', async () => {
      const entry = makeDLQEntry();
      mockRedis.get.mockResolvedValue(JSON.stringify({
        ...entry,
        failedAt: entry.failedAt.toISOString(),
        originalQueuedAt: entry.originalQueuedAt.toISOString(),
      }));
      const result = await dlq.get('job-1');
      expect(result).not.toBeNull();
      expect(result!.failedAt).toBeInstanceOf(Date);
      expect(result!.originalQueuedAt).toBeInstanceOf(Date);
    });
  });

  describe('count', () => {
    it('returns zcard of index', async () => {
      mockRedis.zcard.mockResolvedValue(7);
      const count = await dlq.count();
      expect(count).toBe(7);
    });
  });

  describe('requeue — BUG-4', () => {
    it('preserves originalQueuedAt instead of resetting to now', async () => {
      const originalTime = new Date('2024-01-01T00:00:00Z');
      const entry = makeDLQEntry({ originalQueuedAt: originalTime });
      mockRedis.get.mockResolvedValue(JSON.stringify({
        ...entry,
        failedAt: entry.failedAt.toISOString(),
        originalQueuedAt: originalTime.toISOString(),
      }));
      mockRedis.del = jest.fn().mockResolvedValue(1);
      mockRedis.zrem = jest.fn().mockResolvedValue(1);

      const result = await dlq.requeue('job-1');
      // BUG: originalQueuedAt should be reset to now on requeue
      expect(result?.originalQueuedAt.getTime()).toBe(originalTime.getTime());
    });
  });
});
