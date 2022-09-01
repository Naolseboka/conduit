import { WorkflowHealthReport } from '../WorkflowHealthReport';
import { ExecutionRecord } from '@conduit/analytics';
import { startOfDayUTC, subtractDays } from '@conduit/shared';

function makeRecord(overrides: Partial<ExecutionRecord> = {}): ExecutionRecord {
  return {
    id: `e-${Math.random()}`,
    workflowId: 'wf-1',
    status: 'completed',
    startedAt: new Date(),
    completedAt: new Date(),
    durationMs: 5000,
    organizationId: 'org-1',
    ...overrides,
  };
}

describe('WorkflowHealthReport', () => {
  let report: WorkflowHealthReport;

  beforeEach(() => {
    report = new WorkflowHealthReport();
  });

  describe('generate', () => {
    it('returns empty workflows list when no executions', () => {
      const result = report.generate('org-1', []);
      expect(result.workflows).toHaveLength(0);
      expect(result.overallHealthScore).toBe(100);
    });

    it('assigns grade A to high-success workflows', () => {
      const executions = Array.from({ length: 20 }, () =>
        makeRecord({ status: 'completed', durationMs: 1000 })
      );
      const result = report.generate('org-1', executions);
      expect(result.workflows[0].grade).toBe('A');
    });

    it('assigns lower grade for high failure rate', () => {
      const executions = [
        ...Array.from({ length: 2 }, () => makeRecord({ status: 'completed' })),
        ...Array.from({ length: 8 }, () => makeRecord({ status: 'failed' })),
      ];
      const result = report.generate('org-1', executions);
      expect(['C', 'D', 'F']).toContain(result.workflows[0].grade);
    });

    it('filters executions to only the window', () => {
      const oldDate = subtractDays(new Date(), 40);
      const executions = [
        makeRecord({ completedAt: oldDate }), // outside 30d window
        makeRecord({ completedAt: new Date() }), // inside window
      ];
      const result = report.generate('org-1', executions, 30);
      expect(result.workflows[0].executionCount).toBe(1);
    });

    it('BUG-6: boundary day executions may be double-counted due to >= comparison', () => {
      const windowDays = 30;
      const to = new Date();
      const from = startOfDayUTC(subtractDays(to, windowDays));

      // Execution exactly on the boundary
      const boundaryExec = makeRecord({ completedAt: new Date(from) });

      const result = report.generate('org-1', [boundaryExec], windowDays);
      // With BUG-6, the boundary execution is included; strict > would exclude it
      expect(result.workflows[0].executionCount).toBe(1);
    });
  });
});
