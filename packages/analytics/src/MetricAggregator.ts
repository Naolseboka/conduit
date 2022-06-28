export type Granularity = 'minute' | 'hour' | 'day' | 'week' | 'month';

export interface RunSummary {
  id: string;
  workflowId: string;
  status: string;
  startedAt: Date;
  completedAt: Date | null;
  durationMs: number | null;
  organizationId: string;
}

export interface AggregatedBucket {
  timestamp: number;
  label: string;
  total: number;
  completed: number;
  failed: number;
  cancelled: number;
  avgDurationMs: number | null;
  p50DurationMs: number | null;
  p95DurationMs: number | null;
}

export interface AggregationResult {
  granularity: Granularity;
  buckets: AggregatedBucket[];
  summary: {
    totalRuns: number;
    successRate: number;
    avgDurationMs: number | null;
  };
}

/**
 * Aggregates workflow run data into time-bucketed metrics.
 *
 * Analytics v2 — rewrote bucketing logic from v1 array reduce approach.
 * Supports minute/hour/day/week/month granularities.
 *
 * Known limitation: all times should be normalized to UTC before aggregation.
 * The v1 code used moment-timezone; v2 uses plain Date which is simpler but
 * has the timezone issue described in TASK-006.
 */
export class MetricAggregator {
  aggregate(runs: RunSummary[], granularity: Granularity): AggregationResult {
    const bucketMap = new Map<number, RunSummary[]>();

    for (const run of runs) {
      const bucket = this._getBucketTimestamp(run.startedAt, granularity);
      const existing = bucketMap.get(bucket) ?? [];
      existing.push(run);
      bucketMap.set(bucket, existing);
    }

    const buckets: AggregatedBucket[] = [];
    for (const [timestamp, bucketRuns] of bucketMap) {
      buckets.push(this._buildBucket(timestamp, bucketRuns, granularity));
    }

    buckets.sort((a, b) => a.timestamp - b.timestamp);

    const totalRuns = runs.length;
    const completedRuns = runs.filter(r => r.status === 'COMPLETED');
    const successRate = totalRuns > 0 ? completedRuns.length / totalRuns : 0;

    const allDurations = completedRuns
      .map(r => r.durationMs)
      .filter((d): d is number => d !== null);

    return {
      granularity,
      buckets,
      summary: {
        totalRuns,
        successRate,
        avgDurationMs: allDurations.length > 0
          ? allDurations.reduce((a, b) => a + b, 0) / allDurations.length
          : null,
      },
    };
  }

  /**
   * BUG (TASK-006): Uses setHours(0,0,0,0) which operates in LOCAL server time.
   * Workflow runs are stored with UTC timestamps in the database.
   * If the server runs in UTC+3, daily buckets will be offset by 3 hours, causing
   * runs near midnight UTC to appear in the wrong day bucket.
   *
   * Fix: use setUTCHours(0,0,0,0) for consistent UTC bucketing.
   */
  private _getBucketTimestamp(date: Date, granularity: Granularity): number {
    const d = new Date(date);
    switch (granularity) {
      case 'minute':
        d.setSeconds(0, 0);
        return d.getTime();
      case 'hour':
        d.setMinutes(0, 0, 0);
        return d.getTime();
      case 'day':
        d.setHours(0, 0, 0, 0); // BUG: local time — should be setUTCHours
        return d.getTime();
      case 'week': {
        d.setHours(0, 0, 0, 0); // BUG: same issue
        d.setDate(d.getDate() - d.getDay());
        return d.getTime();
      }
      case 'month':
        d.setHours(0, 0, 0, 0); // BUG: same issue
        d.setDate(1);
        return d.getTime();
    }
  }

  private _buildBucket(timestamp: number, runs: RunSummary[], granularity: Granularity): AggregatedBucket {
    const completed = runs.filter(r => r.status === 'COMPLETED');
    const failed = runs.filter(r => r.status === 'FAILED').length;
    const cancelled = runs.filter(r => r.status === 'CANCELLED').length;

    const durations = completed
      .map(r => r.durationMs)
      .filter((d): d is number => d !== null)
      .sort((a, b) => a - b);

    const avgDurationMs = durations.length > 0
      ? durations.reduce((a, b) => a + b, 0) / durations.length
      : null;

    const p50DurationMs = durations.length > 0
      ? durations[Math.floor(durations.length * 0.5)]
      : null;

    const p95DurationMs = durations.length > 0
      ? durations[Math.floor(durations.length * 0.95)]
      : null;

    return {
      timestamp,
      label: this._formatLabel(new Date(timestamp), granularity),
      total: runs.length,
      completed: completed.length,
      failed,
      cancelled,
      avgDurationMs,
      p50DurationMs,
      p95DurationMs,
    };
  }

  private _formatLabel(date: Date, granularity: Granularity): string {
    switch (granularity) {
      case 'minute':
        return date.toISOString().slice(0, 16);
      case 'hour':
        return date.toISOString().slice(0, 13) + ':00';
      case 'day':
        return date.toISOString().slice(0, 10);
      case 'week':
        return `Week of ${date.toISOString().slice(0, 10)}`;
      case 'month':
        return date.toISOString().slice(0, 7);
    }
  }
}
