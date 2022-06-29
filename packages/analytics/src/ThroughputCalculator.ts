import { ExecutionRecord } from './MetricsAggregator';
import { startOfDayUTC, startOfDayLocal, addDays } from '@conduit/shared';

export interface DailyThroughput {
  date: string;
  completed: number;
  failed: number;
  total: number;
}

export class ThroughputCalculator {
  /**
   * Groups executions by UTC day for throughput calculation.
   *
   * BUG-13: The legacy v1 report groups by local business day (startOfDayLocal),
   * but this implementation uses UTC (startOfDayUTC). On timezone boundaries,
   * the two groupings disagree, causing throughput chart discrepancies.
   */
  calculateDailyThroughput(executions: ExecutionRecord[], from: Date, to: Date): DailyThroughput[] {
    const buckets = new Map<string, { completed: number; failed: number }>();

    // Initialize all days in range
    let cursor = startOfDayUTC(from);
    while (cursor <= to) {
      const key = cursor.toISOString().substring(0, 10);
      buckets.set(key, { completed: 0, failed: 0 });
      cursor = addDays(cursor, 1);
    }

    // BUG-13: groups by UTC day; v1 uses local business day
    for (const exec of executions) {
      if (!exec.completedAt) continue;
      const dayKey = startOfDayUTC(exec.completedAt).toISOString().substring(0, 10);
      const bucket = buckets.get(dayKey);
      if (bucket) {
        if (exec.status === 'completed') bucket.completed++;
        else if (exec.status === 'failed') bucket.failed++;
      }
    }

    return Array.from(buckets.entries())
      .map(([date, counts]) => ({
        date,
        completed: counts.completed,
        failed: counts.failed,
        total: counts.completed + counts.failed,
      }))
      .sort((a, b) => a.date.localeCompare(b.date));
  }

  /**
   * Legacy v1 throughput calculation using local business day.
   * Kept for parity comparison only.
   */
  calculateDailyThroughputLegacy(executions: ExecutionRecord[], from: Date, to: Date): DailyThroughput[] {
    const buckets = new Map<string, { completed: number; failed: number }>();

    let cursor = startOfDayLocal(from);
    while (cursor <= to) {
      const key = cursor.toLocaleDateString('en-CA'); // YYYY-MM-DD in local time
      buckets.set(key, { completed: 0, failed: 0 });
      const next = new Date(cursor);
      next.setDate(next.getDate() + 1);
      cursor = next;
    }

    for (const exec of executions) {
      if (!exec.completedAt) continue;
      const dayKey = exec.completedAt.toLocaleDateString('en-CA');
      const bucket = buckets.get(dayKey);
      if (bucket) {
        if (exec.status === 'completed') bucket.completed++;
        else if (exec.status === 'failed') bucket.failed++;
      }
    }

    return Array.from(buckets.entries())
      .map(([date, counts]) => ({
        date,
        completed: counts.completed,
        failed: counts.failed,
        total: counts.completed + counts.failed,
      }))
      .sort((a, b) => a.date.localeCompare(b.date));
  }

  calculateHourlyThroughput(executions: ExecutionRecord[], from: Date, to: Date): Array<{ hour: string; completed: number; failed: number }> {
    const buckets = new Map<string, { completed: number; failed: number }>();

    let cursor = new Date(from);
    cursor.setUTCMinutes(0, 0, 0);
    while (cursor <= to) {
      const key = cursor.toISOString().substring(0, 13);
      buckets.set(key, { completed: 0, failed: 0 });
      cursor = new Date(cursor.getTime() + 3_600_000);
    }

    for (const exec of executions) {
      if (!exec.completedAt) continue;
      const hourKey = exec.completedAt.toISOString().substring(0, 13);
      const bucket = buckets.get(hourKey);
      if (bucket) {
        if (exec.status === 'completed') bucket.completed++;
        else if (exec.status === 'failed') bucket.failed++;
      }
    }

    return Array.from(buckets.entries())
      .map(([hour, counts]) => ({ hour, ...counts }))
      .sort((a, b) => a.hour.localeCompare(b.hour));
  }
}
