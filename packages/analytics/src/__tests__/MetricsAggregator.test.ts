import { MetricsAggregator, ExecutionRecord } from '../MetricsAggregator';

function makeRecord(overrides: Partial<ExecutionRecord> = {}): ExecutionRecord {
  return {
    id: `exec-${Math.random()}`,
    workflowId: 'wf-1',
    status: 'completed',
    startedAt: new Date('2024-06-01T10:00:00Z'),
    completedAt: new Date('2024-06-01T10:01:00Z'),
    durationMs: 60000,
    organizationId: 'org-1',
    ...overrides,
  };
}

describe('MetricsAggregator', () => {
  let agg: MetricsAggregator;

  beforeEach(() => {
    agg = new MetricsAggregator();
  });

  describe('aggregate', () => {
    it('returns zeros for empty input', () => {
      const result = agg.aggregate([]);
      expect(result.totalExecutions).toBe(0);
      expect(result.successRate).toBe(0);
      expect(result.avgDurationMs).toBe(0);
    });

    it('counts all statuses correctly', () => {
      const records = [
        makeRecord({ status: 'completed', durationMs: 1000 }),
        makeRecord({ status: 'completed', durationMs: 2000 }),
        makeRecord({ status: 'failed', durationMs: undefined }),
        makeRecord({ status: 'cancelled', durationMs: undefined }),
      ];
      const result = agg.aggregate(records);
      expect(result.totalExecutions).toBe(4);
      expect(result.completedExecutions).toBe(2);
      expect(result.failedExecutions).toBe(1);
      expect(result.cancelledExecutions).toBe(1);
    });

    it('computes success rate correctly', () => {
      const records = [
        makeRecord({ status: 'completed' }),
        makeRecord({ status: 'completed' }),
        makeRecord({ status: 'failed' }),
      ];
      const result = agg.aggregate(records);
      expect(result.successRate).toBeCloseTo(2 / 3);
    });

    it('computes avgDurationMs only from completed executions', () => {
      const records = [
        makeRecord({ status: 'completed', durationMs: 1000 }),
        makeRecord({ status: 'completed', durationMs: 3000 }),
        makeRecord({ status: 'failed', durationMs: 500 }),
      ];
      const result = agg.aggregate(records);
      expect(result.avgDurationMs).toBe(2000);
    });

    it('computes p95 duration', () => {
      const durations = Array.from({ length: 100 }, (_, i) => (i + 1) * 100);
      const records = durations.map(d => makeRecord({ durationMs: d }));
      const result = agg.aggregate(records);
      expect(result.p95DurationMs).toBeGreaterThanOrEqual(9000);
    });
  });

  describe('aggregateByWorkflow', () => {
    it('groups executions by workflowId', () => {
      const records = [
        makeRecord({ workflowId: 'wf-1', durationMs: 1000 }),
        makeRecord({ workflowId: 'wf-1', durationMs: 2000 }),
        makeRecord({ workflowId: 'wf-2', durationMs: 3000 }),
      ];
      const result = agg.aggregateByWorkflow(records);
      expect(result.size).toBe(2);
      expect(result.get('wf-1')?.totalExecutions).toBe(2);
      expect(result.get('wf-2')?.totalExecutions).toBe(1);
    });
  });
});
