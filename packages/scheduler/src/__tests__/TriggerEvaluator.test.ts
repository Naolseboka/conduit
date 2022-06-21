import { TriggerEvaluator } from '../TriggerEvaluator';
import { Schedule } from '@conduit/domain';

function makeSchedule(overrides: Partial<ConstructorParameters<typeof Schedule>[0]> = {}) {
  return new Schedule({
    id: 'sched-1',
    workflowId: 'wf-1',
    name: 'Daily Job',
    cronExpression: '0 9 * * *',
    timezone: 'UTC',
    isActive: true,
    nextRunAt: new Date('2024-06-01T09:00:00Z'),
    createdAt: new Date('2024-01-01'),
    updatedAt: new Date('2024-01-01'),
    ...overrides,
  });
}

describe('TriggerEvaluator', () => {
  let evaluator: TriggerEvaluator;

  beforeEach(() => {
    evaluator = new TriggerEvaluator();
  });

  describe('evaluate', () => {
    it('triggers when schedule is due', () => {
      const schedule = makeSchedule({ nextRunAt: new Date('2024-06-01T09:00:00Z') });
      const now = new Date('2024-06-01T09:01:00Z');
      const result = evaluator.evaluate(schedule, now);
      expect(result.shouldTrigger).toBe(true);
    });

    it('does not trigger when schedule is in the future', () => {
      const schedule = makeSchedule({ nextRunAt: new Date('2024-06-01T09:00:00Z') });
      const now = new Date('2024-06-01T08:59:00Z');
      const result = evaluator.evaluate(schedule, now);
      expect(result.shouldTrigger).toBe(false);
    });

    it('does not trigger when schedule is inactive', () => {
      const schedule = makeSchedule({ isActive: false, nextRunAt: new Date('2024-06-01T09:00:00Z') });
      const now = new Date('2024-06-01T10:00:00Z');
      const result = evaluator.evaluate(schedule, now);
      expect(result.shouldTrigger).toBe(false);
      expect(result.reason).toContain('inactive');
    });

    it('does not trigger when nextRunAt is not set', () => {
      const schedule = makeSchedule({ nextRunAt: undefined });
      const result = evaluator.evaluate(schedule, new Date());
      expect(result.shouldTrigger).toBe(false);
      expect(result.reason).toContain('nextRunAt');
    });

    it('triggers exactly at nextRunAt time', () => {
      const runTime = new Date('2024-06-01T09:00:00Z');
      const schedule = makeSchedule({ nextRunAt: runTime });
      const result = evaluator.evaluate(schedule, runTime);
      expect(result.shouldTrigger).toBe(true);
    });
  });

  describe('evaluateCondition', () => {
    it('event condition matches on matching eventType', () => {
      const result = evaluator.evaluateCondition(
        { type: 'event', config: { eventType: 'data.ingested' } },
        { eventType: 'data.ingested' }
      );
      expect(result).toBe(true);
    });

    it('event condition rejects on mismatched eventType', () => {
      const result = evaluator.evaluateCondition(
        { type: 'event', config: { eventType: 'data.ingested' } },
        { eventType: 'data.processed' }
      );
      expect(result).toBe(false);
    });

    it('dependency condition matches on completed dependency', () => {
      const result = evaluator.evaluateCondition(
        { type: 'dependency', config: { workflowId: 'wf-upstream', status: 'completed' } },
        { completedWorkflowId: 'wf-upstream', status: 'completed' }
      );
      expect(result).toBe(true);
    });

    it('manual condition always triggers', () => {
      const result = evaluator.evaluateCondition({ type: 'manual', config: {} }, {});
      expect(result).toBe(true);
    });
  });
});
