import { QueueMetrics, QueueSnapshot } from '../QueueMetrics';

const mockRedis = {
  setex: jest.fn().mockResolvedValue('OK'),
  zadd: jest.fn().mockResolvedValue(1),
  zremrangebyscore: jest.fn().mockResolvedValue(0),
  get: jest.fn(),
  zrangebyscore: jest.fn(),
  keys: jest.fn(),
};

describe('QueueMetrics', () => {
  let metrics: QueueMetrics;

  beforeEach(() => {
    jest.clearAllMocks();
    metrics = new QueueMetrics(mockRedis as any, 'qm');
  });

  describe('recordSnapshot', () => {
    it('persists snapshot and appends to throughput sorted set', async () => {
      const snapshot: QueueSnapshot = {
        queueName: 'test-queue',
        waiting: 5,
        active: 2,
        completed: 100,
        failed: 3,
        delayed: 0,
        paused: 0,
        deadLettered: 1,
        recordedAt: new Date('2024-06-01T10:00:00Z'),
      };

      await metrics.recordSnapshot(snapshot);
      expect(mockRedis.setex).toHaveBeenCalledWith(
        'qm:snapshot:test-queue',
        300,
        expect.any(String)
      );
      expect(mockRedis.zadd).toHaveBeenCalled();
      expect(mockRedis.zremrangebyscore).toHaveBeenCalled();
    });
  });

  describe('getLatestSnapshot', () => {
    it('returns null when no snapshot', async () => {
      mockRedis.get.mockResolvedValue(null);
      const result = await metrics.getLatestSnapshot('no-queue');
      expect(result).toBeNull();
    });

    it('parses and returns snapshot with date', async () => {
      const data = {
        queueName: 'q1',
        waiting: 1,
        active: 0,
        completed: 50,
        failed: 2,
        delayed: 0,
        paused: 0,
        deadLettered: 0,
        recordedAt: '2024-06-01T10:00:00.000Z',
      };
      mockRedis.get.mockResolvedValue(JSON.stringify(data));
      const result = await metrics.getLatestSnapshot('q1');
      expect(result).not.toBeNull();
      expect(result!.recordedAt).toBeInstanceOf(Date);
      expect(result!.completed).toBe(50);
    });
  });

  describe('getThroughputWindow', () => {
    it('computes throughput and error rate', async () => {
      mockRedis.zrangebyscore.mockResolvedValue([
        JSON.stringify({ completed: 30, failed: 5, ts: Date.now() - 1000 }),
        JSON.stringify({ completed: 20, failed: 3, ts: Date.now() - 2000 }),
      ]);

      const result = await metrics.getThroughputWindow('q1', 10);
      expect(result.completedCount).toBe(50);
      expect(result.failedCount).toBe(8);
      expect(result.errorRate).toBeCloseTo(8 / 58);
    });

    it('returns zero values when no data', async () => {
      mockRedis.zrangebyscore.mockResolvedValue([]);
      const result = await metrics.getThroughputWindow('empty-queue', 15);
      expect(result.completedCount).toBe(0);
      expect(result.errorRate).toBe(0);
    });
  });
});
