import { AnalyticsEngine } from '../AnalyticsEngine';
import { ExecutionRecord } from '../MetricsAggregator';

function makeRecord(overrides: Partial<ExecutionRecord> = {}): ExecutionRecord {
  return {
    id: `e-${Math.random()}`,
    workflowId: 'wf-1',
    status: 'completed',
    startedAt: new Date('2024-06-01T10:01:00Z'),
    completedAt: new Date('2024-06-01T10:05:00Z'),
    queuedAt: new Date('2024-06-01T10:00:00Z'),
    durationMs: 4 * 60 * 1000, // 4 min: startedAt to completedAt
    organizationId: 'org-1',
    ...overrides,
  };
}

describe('AnalyticsEngine', () => {
  let engine: AnalyticsEngine;

  beforeEach(() => {
    engine = new AnalyticsEngine();
  });

  describe('compute', () => {
    it('returns analytics with throughput and metrics', () => {
      const executions = [
        makeRecord({ status: 'completed' }),
        makeRecord({ status: 'failed', durationMs: undefined }),
      ];
      const result = engine.compute(executions, {
        organizationId: 'org-1',
        from: new Date('2024-06-01'),
        to: new Date('2024-06-02'),
      });
      expect(result.metrics.totalExecutions).toBe(2);
      expect(result.throughput).toBeDefined();
    });
  });

  describe('BUG-5: avgDurationMs discrepancy', () => {
    it('compute uses completedAt-startedAt (durationMs), not completedAt-queuedAt', () => {
      const exec = makeRecord({
        queuedAt: new Date('2024-06-01T10:00:00Z'),
        startedAt: new Date('2024-06-01T10:01:00Z'),   // 1min queue wait
        completedAt: new Date('2024-06-01T10:05:00Z'), // 4min execution
        durationMs: 4 * 60 * 1000,                    // startedAt → completedAt
      });

      const result = engine.compute([exec], {
        organizationId: 'org-1',
        from: new Date('2024-06-01'),
        to: new Date('2024-06-02'),
      });

      // BUG-5: dashboard shows 4min, v1 report shows 5min (includes queue wait)
      expect(result.metrics.avgDurationMs).toBe(4 * 60 * 1000);
    });

    it('computeLegacyAvgDurationMs includes queue wait time', () => {
      const exec = makeRecord({
        queuedAt: new Date('2024-06-01T10:00:00Z'),
        completedAt: new Date('2024-06-01T10:05:00Z'), // 5min total
        durationMs: 4 * 60 * 1000,
      });

      const legacyAvg = engine.computeLegacyAvgDurationMs([exec]);
      expect(legacyAvg).toBe(5 * 60 * 1000);
    });

    it('legacy duration is always >= standard duration', () => {
      const exec = makeRecord();
      const result = engine.compute([exec], {
        organizationId: 'org-1',
        from: new Date('2024-06-01'),
        to: new Date('2024-06-02'),
      });
      const legacyAvg = engine.computeLegacyAvgDurationMs([exec]);
      expect(legacyAvg).toBeGreaterThanOrEqual(result.metrics.avgDurationMs);
    });
  });
});
