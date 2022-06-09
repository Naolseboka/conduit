import { describe, it, expect, vi } from 'vitest';
import { RetryManager, RetryContext } from '../src/RetryManager.js';

function makeCtx(attempt: number, maxAttempts: number): RetryContext {
  return {
    stepRunId: 'sr_1',
    runId: 'run_1',
    stepId: 'step_1',
    workflowId: 'wf_1',
    organizationId: 'org_1',
    attempt,
    maxAttempts,
    error: new Error('connection timeout'),
    policy: {
      maxAttempts,
      backoffType: 'exponential',
      initialDelayMs: 1000,
      maxDelayMs: 30000,
    },
  };
}

describe('RetryManager', () => {
  describe('decide', () => {
    it('returns retry when within max attempts', () => {
      const rm = new RetryManager();
      expect(rm.decide(makeCtx(1, 3))).toBe('retry');
      expect(rm.decide(makeCtx(2, 3))).toBe('retry');
    });

    it('returns give_up when max attempts exceeded', () => {
      const rm = new RetryManager();
      expect(rm.decide(makeCtx(3, 3))).toBe('give_up');
    });

    it('emits RUN_RETRY_EXCEEDED when giving up', () => {
      const rm = new RetryManager();
      const events: unknown[] = [];
      rm.on('RUN_RETRY_EXCEEDED', (e) => events.push(e));

      rm.decide(makeCtx(3, 3));
      expect(events).toHaveLength(1);
      expect((events[0] as any).type).toBe('RUN_RETRY_EXCEEDED');
    });

    it('returns dead_letter for non-retryable error types', () => {
      const rm = new RetryManager();
      const ctx: RetryContext = {
        ...makeCtx(1, 3),
        policy: {
          maxAttempts: 3,
          backoffType: 'fixed',
          initialDelayMs: 1000,
          retryOn: ['TemporaryError'], // only retry TemporaryError
        },
        error: Object.assign(new Error('permanent'), { code: 'PermanentError' }),
      };
      expect(rm.decide(ctx)).toBe('dead_letter');
    });
  });

  describe('computeDelay', () => {
    it('computes fixed delay', () => {
      const rm = new RetryManager();
      const ctx: RetryContext = {
        ...makeCtx(1, 3),
        policy: { maxAttempts: 3, backoffType: 'fixed', initialDelayMs: 2000 },
      };
      expect(rm.computeDelay(ctx)).toBe(2000);
    });

    it('computes linear delay', () => {
      const rm = new RetryManager();
      const ctx: RetryContext = {
        ...makeCtx(3, 5),
        policy: { maxAttempts: 5, backoffType: 'linear', initialDelayMs: 1000 },
      };
      expect(rm.computeDelay(ctx)).toBe(3000);
    });

    it('computes exponential delay', () => {
      const rm = new RetryManager();
      const ctx: RetryContext = {
        ...makeCtx(3, 5),
        policy: { maxAttempts: 5, backoffType: 'exponential', initialDelayMs: 1000, maxDelayMs: 10000 },
      };
      expect(rm.computeDelay(ctx)).toBe(4000); // 1000 * 2^(3-1)
    });

    it('respects maxDelayMs cap', () => {
      const rm = new RetryManager();
      const ctx: RetryContext = {
        ...makeCtx(10, 20),
        policy: { maxAttempts: 20, backoffType: 'exponential', initialDelayMs: 1000, maxDelayMs: 5000 },
      };
      expect(rm.computeDelay(ctx)).toBe(5000);
    });
  });

  // TODO: test retry scheduling with fake timers
  // TODO: test concurrent retry scenarios
});
