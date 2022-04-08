import { Worker } from '../entities/Worker';

function makeWorker(overrides: Partial<ConstructorParameters<typeof Worker>[0]> = {}) {
  return new Worker({
    id: 'worker-1',
    poolId: 'pool-1',
    hostname: 'host-a',
    pid: 1234,
    status: 'idle',
    registeredAt: new Date('2024-01-01'),
    lastHeartbeatAt: new Date('2024-01-01T10:00:00Z'),
    completedCount: 0,
    failedCount: 0,
    maxConcurrency: 4,
    ...overrides,
  });
}

describe('Worker', () => {
  describe('job assignment', () => {
    it('assigns job and marks busy', () => {
      const w = makeWorker();
      w.assignJob('job-1');
      expect(w.status).toBe('busy');
      expect(w.currentJobId).toBe('job-1');
    });

    it('releases job on success and marks idle', () => {
      const w = makeWorker();
      w.assignJob('job-1');
      w.releaseJob(true);
      expect(w.status).toBe('idle');
      expect(w.currentJobId).toBeUndefined();
      expect(w.completedCount).toBe(1);
    });

    it('releases job on failure and increments failedCount', () => {
      const w = makeWorker();
      w.assignJob('job-1');
      w.releaseJob(false);
      expect(w.failedCount).toBe(1);
      expect(w.completedCount).toBe(0);
    });
  });

  describe('lifecycle', () => {
    it('draining sets status to draining', () => {
      const w = makeWorker({ status: 'busy' });
      w.drain();
      expect(w.status).toBe('draining');
    });

    it('markOffline sets status to offline', () => {
      const w = makeWorker();
      w.markOffline();
      expect(w.status).toBe('offline');
    });

    it('markIdle on non-offline worker sets to idle', () => {
      const w = makeWorker({ status: 'draining' });
      w.markIdle();
      expect(w.status).toBe('idle');
    });

    it('markIdle does not change offline worker', () => {
      const w = makeWorker({ status: 'offline' });
      w.markIdle();
      expect(w.status).toBe('offline');
    });
  });

  describe('isStale — BUG-3', () => {
    it('returns true when elapsed equals threshold (off-by-one bug)', () => {
      const baseTime = new Date('2024-01-01T10:00:00Z');
      const w = makeWorker({ lastHeartbeatAt: baseTime });
      const now = new Date(baseTime.getTime() + 30000);
      // BUG: >= causes this to return true even at exact boundary
      expect(w.isStale(30000, now)).toBe(true);
    });

    it('returns true when elapsed > threshold', () => {
      const baseTime = new Date('2024-01-01T10:00:00Z');
      const w = makeWorker({ lastHeartbeatAt: baseTime });
      const now = new Date(baseTime.getTime() + 31000);
      expect(w.isStale(30000, now)).toBe(true);
    });

    it('returns false when elapsed < threshold', () => {
      const baseTime = new Date('2024-01-01T10:00:00Z');
      const w = makeWorker({ lastHeartbeatAt: baseTime });
      const now = new Date(baseTime.getTime() + 29000);
      expect(w.isStale(30000, now)).toBe(false);
    });
  });

  describe('successRate', () => {
    it('returns 1.0 with no jobs', () => {
      expect(makeWorker().successRate()).toBe(1.0);
    });

    it('calculates correctly', () => {
      const w = makeWorker({ completedCount: 7, failedCount: 3 });
      expect(w.successRate()).toBeCloseTo(0.7);
    });
  });

  describe('isAvailable', () => {
    it('idle is available', () => {
      expect(makeWorker({ status: 'idle' }).isAvailable()).toBe(true);
    });

    it('busy is not available', () => {
      expect(makeWorker({ status: 'busy' }).isAvailable()).toBe(false);
    });

    it('offline is not available', () => {
      expect(makeWorker({ status: 'offline' }).isAvailable()).toBe(false);
    });
  });
});
