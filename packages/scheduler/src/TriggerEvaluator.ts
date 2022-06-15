import { Schedule } from '@conduit/domain';

export type TriggerConditionType = 'cron' | 'event' | 'webhook' | 'manual' | 'dependency';

export interface TriggerCondition {
  type: TriggerConditionType;
  config: Record<string, unknown>;
}

export interface TriggerEvaluation {
  shouldTrigger: boolean;
  reason: string;
  nextEvaluationAt?: Date;
}

export class TriggerEvaluator {
  evaluate(schedule: Schedule, now: Date = new Date()): TriggerEvaluation {
    if (!schedule.isActive) {
      return { shouldTrigger: false, reason: 'Schedule is inactive' };
    }

    if (!schedule.nextRunAt) {
      return { shouldTrigger: false, reason: 'No nextRunAt computed yet' };
    }

    if (schedule.nextRunAt > now) {
      return {
        shouldTrigger: false,
        reason: `Next run scheduled for ${schedule.nextRunAt.toISOString()}`,
        nextEvaluationAt: schedule.nextRunAt,
      };
    }

    return {
      shouldTrigger: true,
      reason: `Schedule due at ${schedule.nextRunAt.toISOString()}`,
    };
  }

  evaluateCondition(condition: TriggerCondition, context: Record<string, unknown>): boolean {
    switch (condition.type) {
      case 'event': {
        const requiredEvent = condition.config['eventType'] as string;
        return context['eventType'] === requiredEvent;
      }
      case 'webhook': {
        const secretHeader = condition.config['secretHeader'] as string | undefined;
        if (secretHeader) {
          return !!context['webhookSecret'];
        }
        return true;
      }
      case 'dependency': {
        const dependsOn = condition.config['workflowId'] as string;
        const requiredStatus = condition.config['status'] as string ?? 'completed';
        return context['completedWorkflowId'] === dependsOn && context['status'] === requiredStatus;
      }
      default:
        return true;
    }
  }

  computeMissedRuns(schedule: Schedule, from: Date, to: Date): number {
    if (!schedule.nextRunAt) return 0;

    const runTime = schedule.nextRunAt.getTime();
    const fromTime = from.getTime();
    const toTime = to.getTime();

    if (runTime < fromTime || runTime > toTime) return 0;

    // Simplified: count how many scheduled runs fit in the window
    // Real implementation would use cron expression to count
    return 1;
  }
}
