import { describe, it, expect } from 'vitest';
import { MetricsAggregator } from '../../src/MetricsAggregator.js';

// Regression: BUG-5 — avgDurationMs was computed from completedAt - startedAt,
// not completedAt - queuedAt. The v1 legacy report included queue wait time,
// so v2 metrics showed lower numbers for the same data.
describe('MetricsAggregator duration metric regression (BUG-5)', () => {
  it('computes duration from startedAt not queuedAt (documents the known divergence)', () => {
    const agg = new MetricsAggregator();
    const now = new Date('2024-01-01T12:00:00Z');
    const result = agg.aggregate([{
      id: 'e-1', workflowId: 'wf-1', status: 'completed',
      organizationId: 'org-1',
      startedAt: new Date(now.getTime() + 5000),  // 5s after queue
      completedAt: new Date(now.getTime() + 15000), // 15s after queue
      queuedAt: now,
      durationMs: 10000,  // startedAt→completedAt = 10s (not 15s)
    }]);
    // avgDurationMs uses durationMs field (completedAt - startedAt), not queuedAt
    expect(result.avgDurationMs).toBe(10000);
  });
});
