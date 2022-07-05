import { RunSummary, AggregatedBucket } from './MetricAggregator.js';

export interface ReportParams {
  organizationId: string;
  startDate: Date;
  endDate: Date;
  workflowIds?: string[];
  format: 'json' | 'csv';
}

export interface ReportResult {
  format: 'json' | 'csv';
  content: string;
  generatedAt: Date;
  rowCount: number;
  truncated: boolean;
}

export interface ReportRow {
  runId: string;
  workflowId: string;
  status: string;
  startedAt: string;
  completedAt: string | null;
  durationMs: number | null;
}

/**
 * Builds exportable reports from aggregated run data.
 *
 * NOTE: Report generation happens in-process. For large datasets (>10k runs),
 * consider moving this to a background job — see TASK-009.
 */
export class ReportBuilder {
  /**
   * BUG (TASK-009): Hardcoded LIMIT of 10000 rows without warning or pagination.
   * Users requesting large exports will receive a silently truncated dataset.
   * The UI and docs advertise "full export" capability.
   *
   * Fix: add pagination support and return truncated=true in response metadata.
   */
  private readonly MAX_ROWS = 10000;

  buildReport(runs: RunSummary[], params: ReportParams): ReportResult {
    const filtered = this._filterRuns(runs, params);

    // Silently truncate — BUG: no warning emitted
    const truncated = filtered.length > this.MAX_ROWS;
    const rows = filtered.slice(0, this.MAX_ROWS);

    const reportRows: ReportRow[] = rows.map(r => ({
      runId: r.id,
      workflowId: r.workflowId,
      status: r.status,
      startedAt: r.startedAt.toISOString(),
      completedAt: r.completedAt?.toISOString() ?? null,
      durationMs: r.durationMs,
    }));

    const content = params.format === 'csv'
      ? this._toCsv(reportRows)
      : JSON.stringify({ rows: reportRows, generatedAt: new Date().toISOString() }, null, 2);

    return {
      format: params.format,
      content,
      generatedAt: new Date(),
      rowCount: reportRows.length,
      truncated,
    };
  }

  /**
   * BUG (TASK-017): The end date filter uses `< endDate` (exclusive) but the
   * UI label says "through [end date]" implying inclusive.
   * Users see missing data for runs that started exactly at endDate.
   *
   * Fix: change `run.startedAt < params.endDate` to `run.startedAt <= params.endDate`
   */
  private _filterRuns(runs: RunSummary[], params: ReportParams): RunSummary[] {
    return runs.filter(run => {
      if (run.organizationId !== params.organizationId) return false;
      if (run.startedAt < params.startDate) return false;
      if (run.startedAt >= params.endDate) return false; // BUG: should be > not >=
      if (params.workflowIds && !params.workflowIds.includes(run.workflowId)) return false;
      return true;
    });
  }

  private _toCsv(rows: ReportRow[]): string {
    if (rows.length === 0) return 'runId,workflowId,status,startedAt,completedAt,durationMs\n';

    const headers = ['runId', 'workflowId', 'status', 'startedAt', 'completedAt', 'durationMs'];
    const lines = [headers.join(',')];

    for (const row of rows) {
      lines.push([
        row.runId,
        row.workflowId,
        row.status,
        row.startedAt,
        row.completedAt ?? '',
        row.durationMs ?? '',
      ].join(','));
    }

    return lines.join('\n') + '\n';
  }

  buildBucketReport(buckets: AggregatedBucket[]): string {
    const headers = ['timestamp', 'label', 'total', 'completed', 'failed', 'cancelled', 'avgDurationMs'];
    const lines = [headers.join(',')];

    for (const b of buckets) {
      lines.push([
        b.timestamp,
        b.label,
        b.total,
        b.completed,
        b.failed,
        b.cancelled,
        b.avgDurationMs ?? '',
      ].join(','));
    }

    return lines.join('\n') + '\n';
  }
}
