import { ExecutionRecord } from '@conduit/analytics';
import { ExecutionSummaryReport, ExecutionSummaryReportOutput } from './ExecutionSummaryReport';
import { WorkflowHealthReport, WorkflowHealthReportOutput } from './WorkflowHealthReport';
import { CsvExporter } from './CsvExporter';
import { Writable } from 'stream';

export type ReportType = 'execution-summary' | 'workflow-health' | 'throughput';

export interface ReportRequest {
  organizationId: string;
  reportType: ReportType;
  from?: Date;
  to?: Date;
  workflowId?: string;
  format?: 'json' | 'csv';
}

export interface ReportResult {
  reportType: ReportType;
  organizationId: string;
  generatedAt: Date;
  format: 'json' | 'csv';
  data: ExecutionSummaryReportOutput | WorkflowHealthReportOutput | Record<string, unknown>;
}

export class ReportBuilder {
  private readonly summaryReport = new ExecutionSummaryReport();
  private readonly healthReport = new WorkflowHealthReport();

  async build(
    request: ReportRequest,
    executions: ExecutionRecord[]
  ): Promise<ReportResult> {
    const format = request.format ?? 'json';

    switch (request.reportType) {
      case 'execution-summary': {
        const from = request.from ?? new Date(Date.now() - 30 * 24 * 3600 * 1000);
        const to = request.to ?? new Date();
        const data = this.summaryReport.generate({
          organizationId: request.organizationId,
          workflowId: request.workflowId,
          from,
          to,
          executions,
        });
        return {
          reportType: 'execution-summary',
          organizationId: request.organizationId,
          generatedAt: new Date(),
          format,
          data,
        };
      }

      case 'workflow-health': {
        const data = this.healthReport.generate(request.organizationId, executions);
        return {
          reportType: 'workflow-health',
          organizationId: request.organizationId,
          generatedAt: new Date(),
          format,
          data,
        };
      }

      default:
        throw new Error(`Unknown report type: ${request.reportType}`);
    }
  }

  async buildCsvExport(
    organizationId: string,
    executions: ExecutionRecord[],
    stream: Writable
  ): Promise<void> {
    // BUG-6/BUG-7 both affect CSV exports: boundary double-counting + premature stream close
    const exporter = new CsvExporter<ExecutionRecord>([
      { header: 'ID', accessor: r => r.id },
      { header: 'Workflow ID', accessor: r => r.workflowId },
      { header: 'Status', accessor: r => r.status },
      { header: 'Started At', accessor: r => r.startedAt.toISOString() },
      { header: 'Completed At', accessor: r => r.completedAt?.toISOString() ?? '' },
      { header: 'Duration (ms)', accessor: r => r.durationMs ?? '' },
      { header: 'Organization ID', accessor: r => r.organizationId },
    ]);

    const filtered = executions.filter(e => e.organizationId === organizationId);
    await exporter.exportToStream(Promise.resolve(filtered), stream);
  }
}
