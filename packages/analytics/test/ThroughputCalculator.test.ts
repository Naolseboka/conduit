import { describe, it, expect } from 'vitest';
import { ThroughputCalculator } from '../src/ThroughputCalculator.js';
import { RunSummary } from '../src/MetricAggregator.js';

function makeRun(startedMsAgo: number, status = 'COMPLETED', durationMs = 5000): RunSummary {
  const startedAt = new Date(Date.now() - startedMsAgo);
  return {
    id: `run_${Math.random().toString(36).slice(2)}`,
    workflowId: 'wf_1',
    status,
    startedAt,
    completedAt: new Date(startedAt.getTime() + durationMs),
    durationMs,
    organizationId: 'org_1',
  };
}

describe('ThroughputCalculator', () => {
  const calc = new ThroughputCalculator();
  const ONE_HOUR_MS = 3600000;

  describe('calculateOverall', () => {
    it('returns correct run count within window', () => {
      const runs = [
        makeRun(1000),     // 1s ago — within 1h window
        makeRun(1800000),  // 30m ago — within 1h window
        makeRun(7200000),  // 2h ago — outside window
      ];

      const result = calc.calculateOverall(runs, ONE_HOUR_MS);
      expect(result.totalRuns).toBe(2);
    });

    it('computes runs per hour correctly', () => {
      const runs = Array.from({ length: 10 }, (_, i) => makeRun(i * 5000));
      const result = calc.calculateOverall(runs, ONE_HOUR_MS);
      expect(result.runsPerHour).toBeCloseTo(10, 0);
    });

    it('handles empty run set', () => {
      const result = calc.calculateOverall([], ONE_HOUR_MS);
      expect(result.totalRuns).toBe(0);
      expect(result.runsPerHour).toBe(0);
    });
  });

  describe('calculatePerWorkflow', () => {
    it('groups by workflow correctly', () => {
      const runs = [
        { ...makeRun(1000), workflowId: 'wf_a' },
        { ...makeRun(2000), workflowId: 'wf_a' },
        { ...makeRun(3000), workflowId: 'wf_b' },
      ];

      const result = calc.calculatePerWorkflow(runs, ONE_HOUR_MS);
      expect(result).toHaveLength(2);
      const wfA = result.find(r => r.workflowId === 'wf_a');
      expect(wfA?.completedRuns).toBe(2);
    });

    it('tracks failed runs separately', () => {
      const runs = [
        { ...makeRun(1000), status: 'FAILED', durationMs: null, completedAt: null },
        { ...makeRun(2000), status: 'COMPLETED' },
      ];

      const result = calc.calculatePerWorkflow(runs, ONE_HOUR_MS);
      expect(result[0].failedRuns + result[0].completedRuns).toBe(2);
    });
  });

  describe('getErrorRate', () => {
    it('computes correct error rate', () => {
      const runs = [
        makeRun(1000, 'COMPLETED'),
        makeRun(2000, 'FAILED'),
        makeRun(3000, 'FAILED'),
        makeRun(4000, 'COMPLETED'),
      ];

      const rate = calc.getErrorRate(runs, ONE_HOUR_MS);
      expect(rate).toBe(0.5);
    });

    it('returns 0 for empty window', () => {
      expect(calc.getErrorRate([], ONE_HOUR_MS)).toBe(0);
    });
  });
});
