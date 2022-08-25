import { ExecutionRecord, MetricsAggregator } from '@conduit/analytics';
import { subtractDays, startOfDayUTC } from '@conduit/shared';

export interface ExecutionSummaryReportInput {
  organizationId: string;
  workflowId?: string;
  from: Date;
  to: Date;
  executions: ExecutionRecord[];
}

export interface ExecutionSummaryReportOutput {
  organizationId: string;
  workflowId?: string;
  from: Date;
  to: Date;
  generatedAt: Date;
  summary: {
    total: number;
    completed: number;
    failed: number;
    cancelled: number;
    successRate: number;
    avgDurationMs: number;
    p95DurationMs: number;
  };
  topFailingWorkflows: Array<{ workflowId: string; failureRate: number; count: number }>;
}

export class ExecutionSummaryReport {
  private readonly aggregator = new MetricsAggregator();

  generate(input: ExecutionSummaryReportInput): ExecutionSummaryReportOutput {
    const { organizationId, workflowId, from, to, executions } = input;

    const filtered = executions.filter(e => {
      const matchOrg = e.organizationId === organizationId;
      const matchWorkflow = workflowId ? e.workflowId === workflowId : true;
      const inRange = e.completedAt && e.completedAt >= from && e.completedAt <= to;
      return matchOrg && matchWorkflow && inRange;
    });

    const metrics = this.aggregator.aggregate(filtered);
    const byWorkflow = this.aggregator.aggregateByWorkflow(filtered);

    const topFailing = Array.from(byWorkflow.entries())
      .filter(([, m]) => m.failedExecutions > 0)
      .map(([wfId, m]) => ({
        workflowId: wfId,
        failureRate: m.failureRate,
        count: m.failedExecutions,
      }))
      .sort((a, b) => b.failureRate - a.failureRate)
      .slice(0, 10);

    return {
      organizationId,
      workflowId,
      from,
      to,
      generatedAt: new Date(),
      summary: {
        total: metrics.totalExecutions,
        completed: metrics.completedExecutions,
        failed: metrics.failedExecutions,
        cancelled: metrics.cancelledExecutions,
        successRate: metrics.successRate,
        avgDurationMs: metrics.avgDurationMs,
        p95DurationMs: metrics.p95DurationMs,
      },
      topFailingWorkflows: topFailing,
    };
  }

  generateLast30Days(organizationId: string, executions: ExecutionRecord[]): ExecutionSummaryReportOutput {
    const to = new Date();
    const from = startOfDayUTC(subtractDays(to, 30));
    return this.generate({ organizationId, from, to, executions });
  }
}
