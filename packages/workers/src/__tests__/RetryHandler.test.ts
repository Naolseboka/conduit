import { RetryHandler } from '../RetryHandler';
import { Job, RetryPolicy } from '@conduit/domain';

function makeJob(overrides: Partial<ConstructorParameters<typeof Job>[0]> = {}) {
  return new Job({
    id: 'job-1',
    executionId: 'exec-1',
    stepName: 'step-a',
    status: 'failed',
    attemptNumber: 1,
    maxAttempts: 3,
    input: {},
    ...overrides,
  });
}

describe('RetryHandler', () => {
  let handler: RetryHandler;

  beforeEach(() => {
    handler = new RetryHandler();
  });

  describe('evaluateRetry', () => {
    it('should retry when attempts remain', () => {
      const job = makeJob({ attemptNumber: 1, maxAttempts: 3 });
      const result = handler.evaluateRetry(job);
      expect(result.shouldRetry).toBe(true);
    });

    it('should not retry when max attempts reached', () => {
      const job = makeJob({ attemptNumber: 3, maxAttempts: 3 });
      const result = handler.evaluateRetry(job);
      expect(result.shouldRetry).toBe(false);
    });

    it('returns positive delayMs when retrying', () => {
      const job = makeJob({ attemptNumber: 1 });
      const result = handler.evaluateRetry(job);
      expect(result.delayMs).toBeGreaterThan(0);
    });

    it('should not retry when error code not in retryable list', () => {
      const policy = RetryPolicy.create({
        maxAttempts: 5,
        initialDelayMs: 1000,
        maxDelayMs: 60000,
        backoffMultiplier: 2,
        retryableErrors: ['TIMEOUT'],
      });
      const job = makeJob({ attemptNumber: 1, maxAttempts: 5 });
      const result = handler.evaluateRetry(job, policy, 'NOT_FOUND');
      expect(result.shouldRetry).toBe(false);
    });
  });

  describe('computeBackoffDelay — BUG-2', () => {
    it('grows exponentially without cap at high attempts', () => {
      const policy = RetryPolicy.create({
        maxAttempts: 20,
        initialDelayMs: 1000,
        maxDelayMs: 60000,
        backoffMultiplier: 2,
      });

      // BUG-2: delay is not capped, grows unbounded
      const delay8 = handler.computeBackoffDelay(8, policy);
      const delay10 = handler.computeBackoffDelay(10, policy);

      // With bug: 2^8 * 1000 = 256_000ms, 2^10 * 1000 = 1_024_000ms (far beyond maxDelayMs)
      expect(delay8).toBe(256_000);
      expect(delay10).toBe(1_024_000);

      // Correct behavior would cap at maxDelayMs (60_000)
      // These assertions document the bug:
      expect(delay8).toBeGreaterThan(policy.maxDelayMs);
      expect(delay10).toBeGreaterThan(policy.maxDelayMs);
    });

    it('is reasonable for low attempt numbers', () => {
      const policy = RetryPolicy.create({
        maxAttempts: 3,
        initialDelayMs: 1000,
        maxDelayMs: 60000,
        backoffMultiplier: 2,
      });
      expect(handler.computeBackoffDelay(1, policy)).toBe(2000);
      expect(handler.computeBackoffDelay(2, policy)).toBe(4000);
    });
  });
});
