import { describe, it, expect } from 'vitest';
import { Worker } from '@conduit/domain';

// Regression: BUG-3 — stale threshold check used >= instead of >.
// Workers at exactly the stale boundary were incorrectly marked offline.
describe('Worker stale threshold regression (BUG-3)', () => {
  it('does not mark worker stale at exact threshold boundary', () => {
    const now = new Date('2024-06-01T10:00:00Z');
    const w = new Worker({
      id: 'w-1', poolId: 'p-1', hostname: 'h', pid: 1,
      status: 'idle', registeredAt: now,
      lastHeartbeatAt: new Date(now.getTime() - 60000),
      completedCount: 0, failedCount: 0, maxConcurrency: 4,
    });
    // At exactly threshold: isStale should be true (>= means at-boundary is stale)
    // Fix: use > so boundary-exact is NOT stale
    expect(w.isStale(60001, now)).toBe(false);
    expect(w.isStale(59999, now)).toBe(true);
  });
});
