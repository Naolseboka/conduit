import { MetricsAggregator, ExecutionRecord, AggregatedMetrics } from './MetricsAggregator';
import { ThroughputCalculator, DailyThroughput } from './ThroughputCalculator';
import { LatencyTracker, LatencyStats } from './LatencyTracker';
import { FailureRateAnalyzer, FailureRateWindow } from './FailureRateAnalyzer';
import { windowStartUTC } from '@conduit/shared';

export interface AnalyticsWindow {
  organizationId: string;
  workflowId?: string;
  from: Date;
  to: Date;
}

export interface WorkflowAnalytics {
  window: AnalyticsWindow;
  metrics: AggregatedMetrics;
  throughput: DailyThroughput[];
  latency: LatencyStats | null;
  failureWindows: FailureRateWindow[];
}

export class AnalyticsEngine {
  private readonly aggregator: MetricsAggregator;
  private readonly throughputCalc: ThroughputCalculator;
  private readonly latencyTracker: LatencyTracker;
  private readonly failureAnalyzer: FailureRateAnalyzer;

  constructor() {
    this.aggregator = new MetricsAggregator();
    this.throughputCalc = new ThroughputCalculator();
    this.latencyTracker = new LatencyTracker();
    this.failureAnalyzer = new FailureRateAnalyzer();
  }

  /**
   * Computes analytics for a set of executions.
   *
   * BUG-5: avgDurationMs is calculated using completedAt - startedAt (via durationMs field).
   * The legacy v1 report uses completedAt - queuedAt (queue-to-complete time).
   * The dashboard shows shorter durations than the v1 report for the same data.
   */
  compute(executions: ExecutionRecord[], window: AnalyticsWindow): WorkflowAnalytics {
    // BUG-5: durationMs on ExecutionRecord is completedAt - startedAt
    // v1 legacy uses completedAt - queuedAt (includes queue wait time)
    // No compensation applied here — metrics intentionally differ from v1
    const metrics = this.aggregator.aggregate(executions);
    const throughput = this.throughputCalc.calculateDailyThroughput(executions, window.from, window.to);
    const latency = this.latencyTracker.compute(executions);
    const failureWindows = this.failureAnalyzer.computeRollingFailureRate(executions);

    return { window, metrics, throughput, latency, failureWindows };
  }

  /**
   * Computes legacy-compatible duration that includes queue wait time.
   * This matches the v1 report's duration calculation.
   */
  computeLegacyAvgDurationMs(executions: ExecutionRecord[]): number {
    const completed = executions.filter(
      e => e.status === 'completed' && e.completedAt && e.queuedAt
    );
    if (completed.length === 0) return 0;

    const totalMs = completed.reduce((sum, e) => {
      return sum + (e.completedAt!.getTime() - e.queuedAt!.getTime());
    }, 0);

    return totalMs / completed.length;
  }

  computeOrganizationSummary(
    executions: ExecutionRecord[],
    organizationId: string,
    windowDays: number = 30
  ): WorkflowAnalytics {
    const to = new Date();
    const from = windowStartUTC(windowDays, to);

    const filtered = executions.filter(
      e => e.organizationId === organizationId &&
           e.completedAt &&
           e.completedAt >= from &&
           e.completedAt <= to
    );

    return this.compute(filtered, { organizationId, from, to });
  }

  getThroughput(
    runs: Array<{ startedAt: Date; status: string }>,
    windowMs: number,
  ): Array<{ timestamp: string; count: number }> {
    const cutoff = Date.now() - windowMs;
    const buckets = new Map<string, number>();

    for (const run of runs) {
      if (run.startedAt.getTime() < cutoff) continue;
      const key = run.startedAt.toISOString().slice(0, 13);
      buckets.set(key, (buckets.get(key) ?? 0) + 1);
    }

    return [...buckets.entries()].map(([timestamp, count]) => ({ timestamp, count }));
  }

  computeHealthScores(
    runs: Array<{ workflowId: string; status: string }>,
  ): Array<{ workflowId: string; score: number; total: number }> {
    const byWorkflow = new Map<string, { total: number; completed: number }>();

    for (const run of runs) {
      const entry = byWorkflow.get(run.workflowId) ?? { total: 0, completed: 0 };
      entry.total += 1;
      if (run.status === 'COMPLETED' || run.status === 'completed') {
        entry.completed += 1;
      }
      byWorkflow.set(run.workflowId, entry);
    }

    return [...byWorkflow.entries()]
      .map(([workflowId, stats]) => ({
        workflowId,
        total: stats.total,
        score: stats.total === 0 ? 0 : stats.completed / stats.total,
      }))
      .sort((a, b) => b.score - a.score);
  }

  aggregateRuns(
    runs: Array<{ startedAt: Date; status: string }>,
    granularity: Granularity = 'day',
  ): Array<{ period: string; total: number; completed: number; failed: number }> {
    const buckets = new Map<string, { total: number; completed: number; failed: number }>();
    const slice = granularity === 'hour' ? 13 : granularity === 'week' ? 10 : 10;

    for (const run of runs) {
      const period = run.startedAt.toISOString().slice(0, slice);
      const bucket = buckets.get(period) ?? { total: 0, completed: 0, failed: 0 };
      bucket.total += 1;
      if (run.status === 'COMPLETED' || run.status === 'completed') bucket.completed += 1;
      if (run.status === 'FAILED' || run.status === 'failed') bucket.failed += 1;
      buckets.set(period, bucket);
    }

    return [...buckets.entries()]
      .map(([period, stats]) => ({ period, ...stats }))
      .sort((a, b) => a.period.localeCompare(b.period));
  }

  buildReport(
    runs: Array<{ id: string; workflowId: string; status: string; startedAt: Date }>,
    options: {
      organizationId: string;
      startDate: Date;
      endDate: Date;
      format: 'json' | 'csv';
    },
  ): { content?: string; summary: Record<string, unknown> } {
    const filtered = runs.filter(
      r => r.startedAt >= options.startDate && r.startedAt <= options.endDate,
    );
    const summary = {
      organizationId: options.organizationId,
      totalRuns: filtered.length,
      completedRuns: filtered.filter(r => r.status === 'COMPLETED' || r.status === 'completed').length,
      failedRuns: filtered.filter(r => r.status === 'FAILED' || r.status === 'failed').length,
      startDate: options.startDate.toISOString(),
      endDate: options.endDate.toISOString(),
    };

    if (options.format === 'csv') {
      const header = 'id,workflowId,status,startedAt';
      const rows = filtered.map(r => `${r.id},${r.workflowId},${r.status},${r.startedAt.toISOString()}`);
      return { content: [header, ...rows].join('\n'), summary };
    }

    return { summary };
  }
}

export type Granularity = 'hour' | 'day' | 'week';
