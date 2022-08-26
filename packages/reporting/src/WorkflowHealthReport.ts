import { ExecutionRecord, MetricsAggregator } from '@conduit/analytics';
import { subtractDays, startOfDayUTC } from '@conduit/shared';

export interface WorkflowHealthScore {
  workflowId: string;
  score: number;
  grade: 'A' | 'B' | 'C' | 'D' | 'F';
  successRate: number;
  avgDurationMs: number;
  executionCount: number;
  trend: 'improving' | 'stable' | 'degrading';
}

export interface WorkflowHealthReportOutput {
  organizationId: string;
  windowDays: number;
  generatedAt: Date;
  workflows: WorkflowHealthScore[];
  overallHealthScore: number;
}

export class WorkflowHealthReport {
  private readonly aggregator = new MetricsAggregator();

  /**
   * Generates a health report for the last N days.
   *
   * BUG-6: Window uses >= boundary on the start date, causing executions on the
   * boundary day to be counted twice when reports are generated at midnight.
   * Should use > (strictly after) the start boundary for non-overlapping windows.
   */
  generate(
    organizationId: string,
    executions: ExecutionRecord[],
    windowDays: number = 30
  ): WorkflowHealthReportOutput {
    const to = new Date();
    const from = startOfDayUTC(subtractDays(to, windowDays));

    // BUG-6: should be e.completedAt > from (strict), not >= from (inclusive)
    const inWindow = executions.filter(
      e => e.organizationId === organizationId &&
           e.completedAt &&
           e.completedAt >= from &&  // BUG-6: double-counts boundary day executions
           e.completedAt <= to
    );

    const byWorkflow = this.aggregator.aggregateByWorkflow(inWindow);

    const previousFrom = startOfDayUTC(subtractDays(from, windowDays));
    const previousInWindow = executions.filter(
      e => e.organizationId === organizationId &&
           e.completedAt &&
           e.completedAt >= previousFrom &&
           e.completedAt < from
    );
    const previousByWorkflow = this.aggregator.aggregateByWorkflow(previousInWindow);

    const workflows: WorkflowHealthScore[] = Array.from(byWorkflow.entries()).map(([workflowId, metrics]) => {
      const score = this.computeHealthScore(metrics.successRate, metrics.avgDurationMs);
      const prevMetrics = previousByWorkflow.get(workflowId);
      const trend = this.computeTrend(metrics, prevMetrics);

      return {
        workflowId,
        score,
        grade: this.scoreToGrade(score),
        successRate: metrics.successRate,
        avgDurationMs: metrics.avgDurationMs,
        executionCount: metrics.totalExecutions,
        trend,
      };
    });

    const overallHealthScore = workflows.length > 0
      ? workflows.reduce((sum, w) => sum + w.score, 0) / workflows.length
      : 100;

    return {
      organizationId,
      windowDays,
      generatedAt: new Date(),
      workflows: workflows.sort((a, b) => a.score - b.score),
      overallHealthScore,
    };
  }

  private computeHealthScore(successRate: number, avgDurationMs: number): number {
    const reliabilityScore = successRate * 70;
    // Penalize slow workflows (> 5 minutes = -10 points max)
    const latencyPenalty = Math.min(10, (avgDurationMs / 300_000) * 10);
    return Math.max(0, Math.min(100, reliabilityScore + 30 - latencyPenalty));
  }

  private scoreToGrade(score: number): 'A' | 'B' | 'C' | 'D' | 'F' {
    if (score >= 90) return 'A';
    if (score >= 75) return 'B';
    if (score >= 60) return 'C';
    if (score >= 40) return 'D';
    return 'F';
  }

  private computeTrend(
    current: ReturnType<MetricsAggregator['aggregate']>,
    previous?: ReturnType<MetricsAggregator['aggregate']>
  ): 'improving' | 'stable' | 'degrading' {
    if (!previous || previous.totalExecutions === 0) return 'stable';
    const delta = current.successRate - previous.successRate;
    if (delta > 0.05) return 'improving';
    if (delta < -0.05) return 'degrading';
    return 'stable';
  }
}
