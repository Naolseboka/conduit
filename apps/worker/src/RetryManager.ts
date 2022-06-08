import { EventEmitter } from 'events';
import { RetryPolicy } from '@conduit/domain';

export interface RetryContext {
  stepRunId: string;
  runId: string;
  stepId: string;
  workflowId: string;
  organizationId: string;
  attempt: number;
  maxAttempts: number;
  error: Error;
  policy: RetryPolicy;
}

export type RetryDecision = 'retry' | 'give_up' | 'dead_letter';

/**
 * Manages retry logic for failed step executions.
 * Emits events consumed by NotificationService for alerting.
 */
export class RetryManager extends EventEmitter {
  decide(ctx: RetryContext): RetryDecision {
    if (ctx.attempt >= ctx.maxAttempts) {
      /**
       * BUG (TASK-002): Emits 'RUN_RETRY_EXCEEDED' event but NotificationService
       * has no registered handler for this event type. Notifications for max-retry
       * exhaustion are silently dropped.
       */
      this.emit('RUN_RETRY_EXCEEDED', {
        type: 'RUN_RETRY_EXCEEDED',
        runId: ctx.runId,
        workflowId: ctx.workflowId,
        organizationId: ctx.organizationId,
        payload: {
          stepId: ctx.stepId,
          attempts: ctx.attempt,
          lastError: ctx.error.message,
        },
        timestamp: new Date(),
      });

      return 'give_up';
    }

    if (this._isNonRetryableError(ctx.error, ctx.policy)) {
      return 'dead_letter';
    }

    return 'retry';
  }

  computeDelay(ctx: RetryContext): number {
    return ctx.policy.computeDelayMs(ctx.attempt);
  }

  private _isNonRetryableError(error: Error, policy: RetryPolicy): boolean {
    if (policy.retryableErrors.length === 0) return false;
    const errorCode = (error as { code?: string }).code ?? error.constructor.name;
    return !policy.retryableErrors.includes(errorCode);
  }

  async scheduleRetry(ctx: RetryContext, delayMs: number): Promise<void> {
    this.emit('retry:scheduled', { ...ctx, delayMs });
    await new Promise(resolve => setTimeout(resolve, delayMs));
    this.emit('retry:executing', ctx);
  }
}
