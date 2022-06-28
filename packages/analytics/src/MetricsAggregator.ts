import { ExecutionStatusValue } from '@conduit/domain';

export interface ExecutionRecord {
  id: string;
  workflowId: string;
  status: ExecutionStatusValue;
  startedAt: Date;
  completedAt?: Date;
  queuedAt?: Date;
  durationMs?: number;
  organizationId: string;
}

export interface AggregatedMetrics {
  totalExecutions: number;
  completedExecutions: number;
  failedExecutions: number;
  cancelledExecutions: number;
  successRate: number;
  failureRate: number;
  avgDurationMs: number;
  p50DurationMs: number;
  p95DurationMs: number;
  p99DurationMs: number;
}

export class MetricsAggregator {
  aggregate(executions: ExecutionRecord[]): AggregatedMetrics {
    const total = executions.length;
    const completed = executions.filter(e => e.status === 'completed');
    const failed = executions.filter(e => e.status === 'failed');
    const cancelled = executions.filter(e => e.status === 'cancelled');

    const durations = completed
      .map(e => e.durationMs)
      .filter((d): d is number => d !== undefined && d >= 0)
      .sort((a, b) => a - b);

    const avgDuration = durations.length > 0
      ? durations.reduce((sum, d) => sum + d, 0) / durations.length
      : 0;

    return {
      totalExecutions: total,
      completedExecutions: completed.length,
      failedExecutions: failed.length,
      cancelledExecutions: cancelled.length,
      successRate: total > 0 ? completed.length / total : 0,
      failureRate: total > 0 ? failed.length / total : 0,
      avgDurationMs: avgDuration,
      p50DurationMs: this.percentile(durations, 0.50),
      p95DurationMs: this.percentile(durations, 0.95),
      p99DurationMs: this.percentile(durations, 0.99),
    };
  }

  aggregateByWorkflow(executions: ExecutionRecord[]): Map<string, AggregatedMetrics> {
    const grouped = new Map<string, ExecutionRecord[]>();
    for (const e of executions) {
      const list = grouped.get(e.workflowId) ?? [];
      list.push(e);
      grouped.set(e.workflowId, list);
    }

    const result = new Map<string, AggregatedMetrics>();
    for (const [workflowId, records] of grouped) {
      result.set(workflowId, this.aggregate(records));
    }
    return result;
  }

  private percentile(sorted: number[], p: number): number {
    if (sorted.length === 0) return 0;
    const idx = Math.floor(sorted.length * p);
    return sorted[Math.min(idx, sorted.length - 1)];
  }
}
