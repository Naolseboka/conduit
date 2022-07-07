import { ExecutionRecord } from './MetricsAggregator';

export interface FailurePattern {
  errorPattern: string;
  count: number;
  percentage: number;
  affectedWorkflows: string[];
  firstSeen: Date;
  lastSeen: Date;
}

export interface FailureRateWindow {
  windowLabel: string;
  from: Date;
  to: Date;
  totalExecutions: number;
  failedExecutions: number;
  failureRate: number;
}

export class FailureRateAnalyzer {
  computeRollingFailureRate(executions: ExecutionRecord[], windowHours: number = 1): FailureRateWindow[] {
    if (executions.length === 0) return [];

    const sortedByTime = [...executions].sort(
      (a, b) => (a.completedAt?.getTime() ?? 0) - (b.completedAt?.getTime() ?? 0)
    );

    const earliest = sortedByTime[0].completedAt ?? new Date();
    const latest = sortedByTime[sortedByTime.length - 1].completedAt ?? new Date();

    const windowMs = windowHours * 3_600_000;
    const windows: FailureRateWindow[] = [];

    let cursor = new Date(earliest);
    cursor.setUTCMinutes(0, 0, 0);

    while (cursor.getTime() <= latest.getTime()) {
      const windowEnd = new Date(cursor.getTime() + windowMs);
      const inWindow = executions.filter(e => {
        const t = e.completedAt?.getTime() ?? 0;
        return t >= cursor.getTime() && t < windowEnd.getTime();
      });

      const failed = inWindow.filter(e => e.status === 'failed').length;
      const total = inWindow.length;

      windows.push({
        windowLabel: cursor.toISOString().substring(0, 16),
        from: new Date(cursor),
        to: windowEnd,
        totalExecutions: total,
        failedExecutions: failed,
        failureRate: total > 0 ? failed / total : 0,
      });

      cursor = windowEnd;
    }

    return windows;
  }

  detectAnomalies(windows: FailureRateWindow[], threshold: number = 0.2): FailureRateWindow[] {
    const avgRate = windows.reduce((sum, w) => sum + w.failureRate, 0) / (windows.length || 1);
    const stdDev = Math.sqrt(
      windows.reduce((sum, w) => sum + Math.pow(w.failureRate - avgRate, 2), 0) / (windows.length || 1)
    );

    return windows.filter(w =>
      w.failureRate > threshold || w.failureRate > avgRate + 2 * stdDev
    );
  }

  compareWithBaseline(
    current: ExecutionRecord[],
    baseline: ExecutionRecord[]
  ): { currentRate: number; baselineRate: number; delta: number; isRegression: boolean } {
    const currentFailed = current.filter(e => e.status === 'failed').length;
    const currentRate = current.length > 0 ? currentFailed / current.length : 0;

    const baselineFailed = baseline.filter(e => e.status === 'failed').length;
    const baselineRate = baseline.length > 0 ? baselineFailed / baseline.length : 0;

    const delta = currentRate - baselineRate;
    return {
      currentRate,
      baselineRate,
      delta,
      isRegression: delta > 0.05,
    };
  }
}
