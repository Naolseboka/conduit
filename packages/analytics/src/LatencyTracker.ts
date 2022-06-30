import { ExecutionRecord } from './MetricsAggregator';

export interface LatencyBucket {
  label: string;
  minMs: number;
  maxMs: number;
  count: number;
  percentage: number;
}

export interface LatencyStats {
  p50: number;
  p75: number;
  p90: number;
  p95: number;
  p99: number;
  min: number;
  max: number;
  mean: number;
  stdDev: number;
  buckets: LatencyBucket[];
}

export class LatencyTracker {
  private readonly bucketBoundariesMs: number[] = [
    100, 500, 1000, 2000, 5000, 10000, 30000, 60000, 300000
  ];

  compute(executions: ExecutionRecord[]): LatencyStats | null {
    const durations = executions
      .filter(e => e.status === 'completed' && e.durationMs !== undefined && e.durationMs >= 0)
      .map(e => e.durationMs as number)
      .sort((a, b) => a - b);

    if (durations.length === 0) return null;

    const sum = durations.reduce((a, b) => a + b, 0);
    const mean = sum / durations.length;
    const variance = durations.reduce((acc, d) => acc + Math.pow(d - mean, 2), 0) / durations.length;

    return {
      p50: this.percentile(durations, 0.50),
      p75: this.percentile(durations, 0.75),
      p90: this.percentile(durations, 0.90),
      p95: this.percentile(durations, 0.95),
      p99: this.percentile(durations, 0.99),
      min: durations[0],
      max: durations[durations.length - 1],
      mean,
      stdDev: Math.sqrt(variance),
      buckets: this.computeBuckets(durations),
    };
  }

  private percentile(sorted: number[], p: number): number {
    const idx = Math.ceil(sorted.length * p) - 1;
    return sorted[Math.max(0, Math.min(idx, sorted.length - 1))];
  }

  private computeBuckets(sorted: number[]): LatencyBucket[] {
    const boundaries = [...this.bucketBoundariesMs];
    const labels = ['<100ms', '100-500ms', '500ms-1s', '1-2s', '2-5s', '5-10s', '10-30s', '30-60s', '1-5min', '>5min'];

    const buckets: LatencyBucket[] = [];
    let prevBoundary = 0;

    for (let i = 0; i <= boundaries.length; i++) {
      const maxBoundary = i < boundaries.length ? boundaries[i] : Infinity;
      const count = sorted.filter(d => d >= prevBoundary && (i === boundaries.length || d < maxBoundary)).length;
      buckets.push({
        label: labels[i] ?? `>${boundaries[boundaries.length - 1]}ms`,
        minMs: prevBoundary,
        maxMs: maxBoundary === Infinity ? Number.MAX_SAFE_INTEGER : maxBoundary,
        count,
        percentage: sorted.length > 0 ? (count / sorted.length) * 100 : 0,
      });
      prevBoundary = maxBoundary === Infinity ? prevBoundary : maxBoundary;
    }

    return buckets.filter(b => b.count > 0 || b.minMs < 1000);
  }

  compareWorkflows(
    workflowA: ExecutionRecord[],
    workflowB: ExecutionRecord[]
  ): { delta: number; pctChange: number } | null {
    const statsA = this.compute(workflowA);
    const statsB = this.compute(workflowB);
    if (!statsA || !statsB) return null;

    const delta = statsB.p95 - statsA.p95;
    const pctChange = statsA.p95 > 0 ? (delta / statsA.p95) * 100 : 0;
    return { delta, pctChange };
  }
}
